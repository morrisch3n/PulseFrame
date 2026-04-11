# Contributing

Thanks for taking the time to contribute to PulseFrame.

## Before You Start

- Search existing issues before opening a new one.
- Keep changes focused. Small, reviewable pull requests are preferred.
- If you change behavior or UI, update the relevant documentation in `README.md` or `instructions.html`.

## Local Development

This project is a static browser app with no build step.

1. Start a local server:

```bash
python3 -m http.server 8000
```

2. Open:

- `http://localhost:8000/index.html`
- `http://localhost:8000/instructions.html`

## Testing Expectations

Before opening a pull request, please do the following:

- Run a syntax check:

```bash
node --check app.js
```

- Manually verify the main flows:
- `Live Input` mode can request audio permission and start rendering
- `Audio File` mode can load a file and render visuals
- Scene switching, palette changes, sliders, and fullscreen still work

## Performance Guidance

- Favor smooth frame pacing over visual complexity.
- Be careful with allocations inside animation loops.
- Test on both larger and smaller screens when changing layout or canvas behavior.

## Pull Request Guidelines

- Describe what changed and why.
- Include screenshots or short screen recordings for visual changes when possible.
- Mention any browser-specific behavior or limitations.
- Avoid unrelated refactors in the same pull request.

## Bug Reports

Helpful bug reports usually include:

- browser and version
- operating system
- whether the issue happens in `Live Input` or `Audio File` mode
- the selected input device, if relevant
- steps to reproduce
- expected behavior
- actual behavior
- console errors, if any

