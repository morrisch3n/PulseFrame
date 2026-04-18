#!/usr/bin/env python3
"""PulseFrame local server with YouTube audio proxy support."""

import http.server
import json
import socketserver
import subprocess
import sys
import urllib.parse
import urllib.request

PORT = 8000


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Range, Content-Type")
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/youtube_audio"):
            self.handle_youtube_audio()
        else:
            super().do_GET()

    def handle_youtube_audio(self):
        parsed = urllib.parse.urlparse(self.path)
        params = urllib.parse.parse_qs(parsed.query)
        url = params.get("url", [""])[0]

        if not url:
            self.send_error(400, "Missing url parameter")
            return

        try:
            # Get the direct audio stream URL using yt-dlp
            result = subprocess.run(
                ["yt-dlp", "-f", "bestaudio[ext=m4a]/bestaudio", "--no-playlist", "-g", url],
                capture_output=True,
                text=True,
                timeout=30,
            )

            if result.returncode != 0:
                self.send_error(500, f"yt-dlp error: {result.stderr}")
                return

            audio_url = result.stdout.strip().splitlines()[0]
            if not audio_url:
                self.send_error(500, "Could not extract audio URL")
                return

            # Determine content type from URL or default to audio/webm
            content_type = "audio/webm"
            if ".m4a" in audio_url or "mime=audio%2Fmp4" in audio_url:
                content_type = "audio/mp4"
            elif "mime=audio%2Fwebm" in audio_url:
                content_type = "audio/webm"

            # Proxy the audio stream with range support
            headers = {
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
            }

            # Forward Range header if present
            range_header = self.headers.get("Range")
            if range_header:
                headers["Range"] = range_header

            req = urllib.request.Request(audio_url, headers=headers)

            with urllib.request.urlopen(req, timeout=60) as response:
                self.send_response(response.status)
                for key, value in response.headers.items():
                    if key.lower() in ("content-type", "content-length", "content-range", "accept-ranges"):
                        self.send_header(key, value)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Accept-Ranges", "bytes")
                self.end_headers()

                # Stream in larger chunks for audio
                while True:
                    chunk = response.read(65536)
                    if not chunk:
                        break
                    self.wfile.write(chunk)

        except Exception as e:
            self.send_error(500, str(e))


if __name__ == "__main__":
    with socketserver.TCPServer(("", PORT), Handler) as httpd:
        print(f"PulseFrame server running at http://localhost:{PORT}")
        print("Press Ctrl+C to stop")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")
            sys.exit(0)
