# Security and privacy

[Report a vulnerability privately on GitHub](https://github.com/saadkamal/opensky/security/advisories/new). Include the version, your desktop setup, steps to reproduce the problem with sample data and the likely impact. Keep keys, recordings, personal screenshots and exploit details out of public issues. Security fixes target the latest release.

Use that channel for suspected approval bypasses, unintended data sharing, exposed credentials or compromised downloads. If a key was exposed, revoke it at the provider. Never send the key in a report. The [maintainer](GOVERNANCE.md) will follow up privately, verify the affected versions and coordinate a fix and disclosure with the reporter. Please wait for coordinated disclosure before publishing details.

## Reviewing contributions

Review the latest diff, including tests, generated files, workflow changes and instructions for coding agents. A passing build is only part of the evidence. Ask for a regression test that exercises the failure as well as the successful path.

| If a change touches… | Check before merging |
| --- | --- |
| Clicks, typing or replay | Stop during a wait, change focus and replace the target. No later input should reach the desktop. See [input tests](test/input-guard.test.js) and [workflow tests](test/workflows.test.js). |
| Renderer or approval | Keep sandboxing and context isolation. The command bar cannot approve its own actions, and a broken preview must cancel. See [preload tests](test/preload.test.js) and [Electron smoke checks](scripts/smoke-controls.js). |
| Providers or capture | Document what leaves the computer and when sharing ends. Check credential isolation, redirects, cancellation and cleanup using synthetic data. See [provider tests](test/provider-environment.test.js) and [gateway tests](test/custom-gateway.test.js). |
| Dependencies, CI or releases | Explain new code and permissions. Inspect install hooks, scripts and lockfile changes. Preserve [update verification](test/updates.test.js) and [packaged file checks](test/verify-sources.test.js). |

Before approving a fork’s workflow, inspect what will run. Use read-only permissions and disposable runners for untrusted code. Keep signing and publishing separate. Pin actions to full commit SHAs. Never run PR code in a privileged workflow or give it secrets. See [GitHub’s secure use guide](https://docs.github.com/en/actions/reference/security/secure-use).

## Before you let Opensky act

Opensky can click and type in apps with your desktop permissions. A model can misread a request, pick the wrong window or follow malicious instructions on a page. Opensky uses local approval checks for model actions. The app can’t determine every consequence of a shortcut or click. Keep private windows closed, watch each action and use a separate desktop with sample data when testing.

**Press Stop in the bar or tray to end the session.** You can use the tray even when the bar is hidden. Stop cancels pending work. It can’t undo a click or keystroke that already reached an app. On Omarchy, set up the [stop shortcut](docs/linux.md) before testing.

## What leaves your computer?

| Connection | What gets sent and where |
| --- | --- |
| Built-in commands | No model call. Screenshots replace the clipboard contents. Recordings go to local files. Clipboard managers and sync services may keep copies. Stop any live session first if you want to end sharing. |
| Ollama or MonstarX Studio | Text and screenshots go to the selected local vision server. For speech, Whisper receives command audio on this computer. An exact built-in transcript runs locally without a vision call. Whisper can mishear commands. |
| MiniCPM Live | While listening, one second of audio and a screen image at a time go to Studio’s local MiniCPM server. Replies are text only. The server writes temporary media on disk. A crash or forced exit may leave files behind. |
| ChatGPT via Codex | Prompts and selected screenshots go to ChatGPT through a local Codex process. While **Settings → Voice → Turn speech into text on this computer** is on, microphone audio stays here. It’s on by default in the macOS and Windows apps. While it’s off, voice clips go to ChatGPT if the model accepts audio. It’s off by default on Linux, even if [a Whisper server](docs/local.md#using-whisper-with-a-chatgpt-subscription) is running, and it stays off after an update if you turned it off before. The same page shows who hears you. Exact navigation shortcuts can run locally. Other spoken requests send the transcript and a screenshot to ChatGPT. If Whisper fails, voice stops. Opensky uses a temporary thread with a desktop tool. For identical screenshots, Opensky usually sends an unchanged-screen note with the action result and any enabled control hints. If the screen changed and the next request only waits, Opensky sends the settled image once more even if it is identical. This can add one image to the model input per screen change. Codex manages sign-in and may keep local logs or apply its own policies. |
| Private on this computer | Nothing. Whisper and the Qwen3-VL model both run here. The one-time model download comes from [Hugging Face](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF), which receives your IP address. |
| OpenAI API | Whisper transcribes speech on this computer. For model requests, OpenAI receives your text, recent conversation, tool results and a current screenshot. Requests ask OpenAI not to store the response. Exact built-in commands bypass OpenAI. |
| OpenAI Realtime | OpenAI receives microphone audio while Opensky is listening, plus prompts and selected screen images. |
| Google AI Studio without Live | Whisper transcribes speech on this computer. For model requests, Google receives your text, recent conversation, tool results and a current screenshot. On the free plan, Google may use what you send to improve its products. |
| [OpenAI-compatible API](#custom-gateways) | The server you choose receives your prompt or transcript, custom instructions, recent conversation, tool results and current screenshots. Whisper processes microphone audio locally. Exact built-in commands bypass the server. |
| Vercel AI Gateway | The model list comes from Vercel’s public catalog without credentials. Whisper transcribes speech on this computer. For model requests, Vercel and the selected upstream provider receive your text, recent conversation, tool results and a current screenshot. Exact built-in commands bypass the gateway. |
| DeepSeek API | Whisper transcribes speech on this computer. For model requests, DeepSeek receives your text, recent conversation, tool results and a current screenshot. Your key is used to list models. Exact built-in commands bypass DeepSeek. |
| OpenRouter API | OpenRouter and the providers it routes to receive text and screenshots. On macOS and Windows, Whisper transcribes speech on this computer. On Linux, they also receive voice clips if the model accepts audio. Opensky uses OpenRouter’s public catalog to list models. |
| TrustedRouter API | Opensky uses TrustedRouter’s public model catalog without credentials. For model requests, TrustedRouter and the model provider receive your prompt or transcript, custom instructions, recent conversation, tool results and current screenshots. Whisper transcribes microphone audio on this computer. Exact built-in commands bypass the gateway. |
| Claude Code | Opensky runs the `claude` CLI already installed and signed in on this computer, with every built-in tool, MCP server, skill and saved setting turned off and session saving disabled. Anthropic receives your prompt or transcript, custom instructions, tool results and current screenshots, under the plan or account Claude Code is signed in with. Claude only returns a plan, which Opensky checks and runs like any other desktop tool call. Whisper transcribes microphone audio on this computer. Opensky removes `*_API_KEY` variables from Claude Code's environment. |
| Gemini Live · Google AI Studio | Google receives your microphone audio and updates from your primary screen throughout a listening session. |
| Gemini Live · OpenRouter | OpenRouter and Google receive the same kinds of audio and screen updates. |

### Custom gateways

Only connect to a server you trust to see your screen and suggest desktop actions. Use HTTPS for remote servers. HTTP works on `localhost`, `127.0.0.1` and `[::1]`. Since 0.9.0, HTTP also works for private network addresses (10.x, 172.16–31.x, 192.168.x, `.local` and IPv6 local addresses). Opensky warns you first, because others on a shared network could read your screenshots and key.

**When you connect a server in setup**, Opensky asks it for its model list, then sends up to four models a tiny picture with two colors to find out which ones can see. It doesn’t send your screen until you ask for something.

 Opensky rejects redirects, credentials in the URL, query strings and fragments. The URL is stored in plain text, so keep secrets out of the path too.

Enter a key when you connect your server, if it needs one, or set both `OPENSKY_CUSTOM_BASE_URL` and `OPENSKY_CUSTOM_API_KEY` before starting Opensky. The environment key takes precedence only at the matching API root. Opensky never borrows a key from another provider. Changing the host, port, scheme or path clears the previous saved key and turns off automatic listening. A trailing slash makes no difference.

### Local connections

The macOS and Windows apps include a Whisper server. It starts when you first use voice, listens only on IPv4 loopback at a random port and secret path, and exits with Opensky. It needs no network access and doesn't save your audio. The local vision server in those versions works the same way. It starts only if you choose **Keep it on this Mac** or **this PC**, and has no web page, no tools and no access to your files beyond the model.

Use [trusted local servers](docs/local.md). Disable Ollama cloud features and Studio network sharing for offline use. Opensky restricts these requests to IPv4 loopback, rejects redirects and checks model metadata. The checks can catch a wrong server or model. They can’t authenticate another program running under your account. Keep other users and untrusted software away from the ports. The initial model and server downloads require internet access.

### While Gemini Live is listening

**Sharing continues through silence.** A private notification or someone talking nearby can become part of the session. Opensky samples your primary screen at up to one frame per second and sends extra images with typed commands and the results of actions. In text-only mode, it sends images on demand.

### Active window controls

[Saved workflows](docs/commands.md#save-and-replay-a-workflow) store names and command templates in plain text in the app data directory. Only save templates you trust. Enter private values at replay time, and stop any live audio or video sharing first. Opensky keeps recognized workflow requests from the bar and local Whisper out of model conversations. Sensitive steps still require approval even if you have reduced prompts for model actions.

Opensky can read names, roles, locations and local identifiers for supported controls in the foreground window. These checks use macOS Accessibility, Windows UI Automation or Linux AT-SPI on X11. They exclude editable values and password fields. They run during requests, never as a continuous background scan. Opensky drops the map when you stop or finish a task.

With each picture for a request, and again before it types, Opensky also asks the system which control has the keyboard. It keeps only a random or hashed identifier and a position, for any kind of control including a password field. It never asks for that control’s name or text. The answer stays in memory on your computer and isn’t logged or sent. On Windows, a small helper process starts when the bar opens, so that the answer comes quickly. It looks only when asked, and ends after 10 minutes without work or when Opensky quits.

Screenshots still cover the primary display.

For [numbered navigation](docs/commands.md#choose-a-control-by-number), Opensky holds the selected window's control references locally between commands for up to 20 seconds. The overlay receives only badge positions. A numbered click requires local review, including a screen preview, and consumes the list. Stop clears the list. Number commands recognized from typed input or local Whisper do not send the selection or preview to a model.

**Settings → More → Share button names** is off by default. Turning it on adds up to 48 control names, roles and center points to supported model requests. Screen readers may see labels you can’t see in the app, including private text. Filtering can miss sensitive names. Treat the active connection and any upstream model provider as recipients. Changing the connection resets this option. The switch does not control text already visible in screenshots, audio, or previous requests.

### When Opensky asks first

**Only when it matters** is the default for new setups. Opensky asks before a step that could pay, order, send, post, share, delete, move, record, run a command, install something or accept terms. It doesn’t ask for other clicks, typing or shortcuts. An earlier version also had a level called “Clicks and typing”. That level is gone, and anyone who had it now has this one. Version 0.8.0 saved **Every click and keystroke** for everyone, so 0.9.1 moves it to this level once, and a message in the bar says so. If you choose it again, it stays. **Never** isn’t changed.

Opensky decides on this computer, using:

- the name of the button or link, in 15 languages
- the app in front. Return runs a command in a terminal and sends a message in a chat app
- the key, such as Delete in File Explorer or Command + Delete

A model must also say what each step causes. That can only add a question. If Opensky can’t name a button, doesn’t know which app is in front, or gets no answer from the model, it asks.

**This can still miss something.** A page can give a button a harmless name, or draw one Opensky can’t read. If it can’t read the button, a model that was tricked by the page could call the click harmless. **Every click and keystroke** asks before each click, text entry, recording, copied screen region and most shortcuts. Use it for anything sensitive. **Never** turns the questions off. A misread request or malicious page could then trigger an action you didn’t intend.

A question shows the action, the app, and the exact text with hidden characters made visible. It never shows the model’s description of its own plan. You can’t allow long text until you scroll to its end. Clicks in the first 400 ms are ignored, and no answer within 24 seconds means no.

While voice is on, you can say **Allow** or the other button. Speech is recognized on this computer, even with a live model, and nothing said during a question reaches the AI. Only the whole word counts, and only if you say it after the question appears. **A video or another person could say it too**, so paying, deleting, running a command and clicking something Opensky can’t read need a click or <kbd>⌘</kbd> <kbd>⇧</kbd> <kbd>Return</kbd> (<kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Enter</kbd>).

Numbered selections and sensitive workflow steps ask at every level. Checks for target changes, your own input, repeated actions and cancellation also run at every level. Switching to another connection changes **Never** back to **Only when it matters**. Model replies and tool results can’t change this setting. Built-in commands that you say or type yourself run without a question.

On Mac, Windows and X11, Opensky checks which window has keyboard focus before a typing or shortcut step and again before sending input. A missing or different window pauses the step, even if the screen looks the same. While the keyboard moves between two apps, Windows can name no window for a few milliseconds, or the taskbar. Opensky then looks again for up to 0.4 seconds and sends nothing meanwhile. A step that already has a window continues only in that one. The window identifier stays on your computer. A previous click can select a window for the next step. Focus can still change after a check, so stay at the keyboard.

Text and most shortcuts are also compared with the picture the decision was based on:

- **The app says which control has the keyboard.** It must be the same control in the same place, and its part of the screen must look the same. If the app names only the window at first, Opensky asks twice more within a quarter of a second, and still counts anything you did meanwhile. Changes elsewhere, such as a video, a clock or a list of suggestions, don’t pause the step.
- **The app doesn’t say**, names something as large as a whole page or as small as a cursor, or the answer came late and you did something meanwhile. The whole window must look the same.
- **You clicked something or pressed a key since that picture.** Some apps reuse one text box for every conversation, so the whole window must look the same. Opensky counts mouse and key presses for this and doesn’t record which or where. Clicking **Allow** or pressing its shortcut doesn’t count. On Linux, Opensky can’t count them and always compares the whole window.
- **You click something or press a key right after Opensky’s own input, or click while it types.** Opensky doesn’t send the rest until it has looked at the screen again, or it pauses. A page that moves to another box by itself, such as the next digit of a code, is followed.
- **The window isn’t known either**, as on Wayland. The whole screen must look the same.

Right after you answer a question, the bar can still be in the picture. If something looks different then, Opensky looks again for up to 0.4 seconds, and stops if it stays different. After its own input, Opensky waits briefly for the screen to settle and compares the next step with that. If it doesn’t settle, the last picture counts. A few changed pixels are ignored, so that a blinking cursor doesn’t pause a step. One changed letter can be missed for the same reason. Tab, the arrow keys, Escape and a few browser shortcuts get only the window check.

On Mac and Windows, moving your mouse doesn’t pause Opensky. Typing, opening the bar, **Stop** and <kbd>Esc</kbd> do. Just before each click, Opensky checks that the target looks the same, then sends the click to that exact place. If the app named the button or link, Opensky also asks whether it’s still the same one, and stops if it isn’t or if the app doesn’t answer. On Windows that question goes through a helper that can take too long to start on a slow computer. Only then, the button’s window must still have the keyboard and the picture decides, as it does for a button without a name. If Opensky can’t tell which window has the keyboard, it stops. Nothing is clicked twice. [How it shares the mouse](docs/commands.md#your-mouse-and-opensky)

For a request such as “point to the pause button”, Opensky can check for an exact English text match in a frame it has already shared. The text reader runs locally with bundled files. A match can reposition a visual label. It cannot trigger a click. Treat the marker as a suggestion, especially on a changing screen.

Opening Settings or pressing **Stop** ends sharing. The Google connection keeps its session resumption handle in memory. Read [Google’s data-use terms](https://ai.google.dev/gemini-api/terms) before sharing sensitive content, especially on the free tier.

### When Opensky starts

On Mac and Windows, opening the bar turns on the microphone when speech is turned into text on your computer and you’ve already allowed the microphone. Hiding the bar turns it off. Your computer shows its own microphone sign while it’s on. Turn this off under **Settings → Voice → Start listening when Opensky opens**. If you set up an earlier version and it was off there, it stays off.

**A live conversation doesn’t start by itself,** because it sends your voice and your primary screen to that company. Neither does ChatGPT when it hears you directly. You can turn it on in the same place. Switching to another AI turns it off again.

**Settings → Open at login** is also optional. It registers an XDG autostart entry on Linux, a login item on macOS or a Run entry on Windows, depending on your system. Opensky then starts in the tray without showing the bar. A login start never turns on the microphone or screen sharing, even when **Start listening when Opensky opens** is on; voice only starts after you open the bar. Opensky records no separate copy of this setting, so **Quit Opensky** leaves the OS entry in place until you turn the option off.

## What setup downloads

Both downloads start only when you choose that AI in setup. Opensky checks the size and a digest built into the app before using a file, resumes after a lost connection and deletes anything that doesn’t match.

- **ChatGPT.** If Codex isn’t installed, Opensky downloads one pinned version of OpenAI’s program from the npm registry. It takes only that program out of the package, runs no install scripts and keeps it in its own data folder. If you already have Codex, Opensky uses yours.
- **Private on this computer.** The Qwen3-VL 2B model, 1.9 GB, from a Hugging Face repository owned by Qwen.

**An API key is checked before it’s saved.** Opensky makes one request to the service the key belongs to. For most services it reads the model or account information. TrustedRouter shows its models to anyone, so Opensky sends it the word “Hi” instead, which can cost a fraction of a cent. If you pick the service yourself because the key could belong to several, only that one receives it.

## Dependency checks

From a reviewed checkout, run `node scripts/check-lockfile.js`, `npm ci --ignore-scripts` and `npm run audit:deps`. [CI](.github/workflows/ci.yml) runs these checks on macOS, Windows and Linux for pull requests and pushes to `main`. Before installation, the [lockfile check](scripts/check-lockfile.js) checks registry tarball URLs, SHA-512 metadata and declared install hooks. The install skips lifecycle scripts. Later build and test commands still execute code from the checkout and its dependencies.

The audit inspects installed dependencies, runs [npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit/) including build tools and verifies registry signatures and available attestations. A moderate or higher advisory fails the check. Use `npm audit --omit=dev` to see production packages separately. Electron itself is a development dependency, so check both.

Opensky uses NSIS and ZIP for Windows. The packaging tool also declares a peer for Squirrel.Windows, which brings in an older copy of [glob](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g). The project [npm configuration](.npmrc) disables automatic peer installation. `npm ls --all` reports that missing Squirrel peer. The [dependency check](scripts/check-dependencies.js) allows that specific omission and fails on other dependency problems. The [packaging check](scripts/verify-package.js) also rejects build tools such as `glob` in the desktop app.

These checks cover known npm advisories and package integrity. They cannot establish that all code is safe. They do not audit external model servers, downloaded weights or services you connect to Opensky.

## Mac permissions

macOS ties each permission to an app’s ID and signature. Release builds share both, so an update keeps its permissions. A build from source used to have the same ID with another signature. System Settings could then show Opensky switched on while macOS refused it. `npm run pack` now builds **Opensky Dev** with its own ID.

To repair an old entry, Opensky runs Apple’s `tccutil reset` when you press the button for a permission that’s off. It does this at most once per permission each time it runs, only in an installed app and only for its own ID. This removes Opensky’s entry. It never grants access. You still decide in the macOS window or in System Settings.

## Update checks

The installed app asks GitHub for public releases shortly after it starts and every 24 hours while it runs. The request contains no commands, settings, API keys, screenshots or audio. GitHub receives your IP address. Before the first check, a message in the bar names GitHub and offers **Keep on** or **Turn off**. Nothing is sent until that message has been on your screen. If you don’t answer, updates stay on. If you turned checks off in an earlier version, they stay off. Change it under **Settings → More → Updates → Update automatically**.

When there’s a new version, Opensky downloads it in the background without asking. It installs when you quit Opensky or press **Restart**, and never restarts by itself. If you turn updates off after a download, that version can still install when you quit on a Mac. A copy that can’t replace itself, such as the Windows ZIP or the Linux archive, only shows a link. **Check for updates** works either way and asks before it downloads.

The updater checks the file against the SHA-512 digest in the release metadata. Mac updates also require a valid app signature, and Windows updates one from the same publisher. The Linux AppImage and its digest come from the same GitHub release, so this check alone cannot protect against a compromised release account.

## Where keys and settings live

- Opensky ships without provider keys. It encrypts saved keys with Electron’s `safeStorage`. On Linux, it won’t save a key if the only available backend is `basic_text`. You can also use [environment variables](README.md#choose-a-connection).
- On startup, Opensky keeps its provider credentials in the main process and removes variables ending in `_API_KEY` from the environment it passes to other apps. This leaves your shell unchanged. If an app needs its own key, launch it separately.
- Both OpenRouter connections use the same key. Removing it affects both. TrustedRouter, Vercel AI Gateway, DeepSeek, Google and OpenAI each have their own key.
- Opensky also stores how far you got in setup, your shortcut, where its icon appears and whether voice is on.
- Opensky stores custom instructions and connection preferences in plain text in Electron’s user data directory. Keep secrets out of custom instructions.

## Linux permissions

On GNOME with Wayland, Opensky uses the desktop portal. GNOME asks first and shows an indicator while sharing is on. Stop ends the sharing session, and only a new command or voice session starts another. If you let GNOME remember the choice, Opensky keeps a restore token in its settings folder, readable only by your user. To paste text your keyboard layout can’t type, Opensky briefly puts it on the clipboard, then restores what was there unless you copied something new.

On Hyprland, `grim` can capture a display without a portal prompt. Input tools run as the current user. Never start Opensky as root or disable the Chromium sandbox to fix a launch failure.

The [niri and Sway experiment](docs/linux.md#niri-and-sway) accepts four commands directly from the bar and disables voice and model requests. If session detection fails, Opensky exits before loading saved listening preferences. Keyboard commands are disabled because a focus change can redirect keystrokes. Compositor replies can include window titles. Opensky checks focus locally and retains only the window and process IDs and output name. Scrolling goes to the pointer, which can be over another window. `screenshot` uses `grim` without a portal prompt and `wl-copy` to replace the clipboard. Clipboard history tools may keep the image.

See the [MIT license](LICENSE) for warranty terms.
