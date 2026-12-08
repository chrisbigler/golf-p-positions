# Golf P-Positions

**An open-source agent skill by Big Swing Tempo**

Turn a short golf swing video into ten consistent, enhanced P-position photos and a labeled, vertical collage. The skill uses a multimodal agent to identify the swing checkpoints and conventional software to extract and process the original frames. No generative swing imagery or custom golf-specific ML model is required.

## Phone app: Swing Check

[`app/`](app/) is a phone web app that does the whole job on your phone with no AI chat needed. Film a swing at the range, pick the video, and it finds P1-P10 automatically, draws the shaft, shoulder and hip lines, gives plain-English feedback with a drill, and keeps a history of your swings. See [app/README.md](app/README.md).

## Example output

Ten P-position photos extracted from a single swing video, with consistent framing, 3× upscaling and sharpening. These are actual video frames, not AI-generated swing images.

[![Example output: P1 through P10 in a two-row gallery](docs/examples/tiger/tiger-p1-p10-gallery.jpg)](docs/examples/tiger/tiger-p1-p10-gallery.jpg)

**View individual full-resolution photos:** [P1](docs/examples/tiger/tiger-p01.jpg) · [P2](docs/examples/tiger/tiger-p02.jpg) · [P3](docs/examples/tiger/tiger-p03.jpg) · [P4](docs/examples/tiger/tiger-p04.jpg) · [P5](docs/examples/tiger/tiger-p05.jpg) · [P6](docs/examples/tiger/tiger-p06.jpg) · [P7](docs/examples/tiger/tiger-p07.jpg) · [P8](docs/examples/tiger/tiger-p08.jpg) · [P9](docs/examples/tiger/tiger-p09.jpg) · [P10](docs/examples/tiger/tiger-p10.jpg)

The gallery above is arranged for the README; the skill also exports a vertical two-column, five-row collage. Checkpoints are visually selected and may be approximate.

*Example imagery is separate from the MIT-licensed software; rights in the original footage and its extracted frames remain with their respective rights holders.*

## Choose how you want to use it

Choose the workflow that matches your AI tool. **You only need one method.** All desktop agents use the same skill folder and Python script.

| Platform | Setup | Guide |
|---|---|---|
| ChatGPT mobile | Upload a video and copy a prompt | [Method 1](#method-1-quick-start-on-your-phone) |
| Codex | Copy a setup prompt or install manually | [Method 2](#method-2-install-and-run-with-codex-on-your-computer) |
| Grok Build | Copy a setup prompt or install manually | [Method 3](#method-3-grok-build) |
| Claude Code | Copy a setup prompt or install manually | [Method 4](#method-4-claude-code) |

The skill is free and open source. Your chosen AI tool may have its own subscription, usage limits or API charges. Grok Build and Claude Code installation paths are documented below, but their end-to-end swing extraction accuracy and delivery have not yet been independently tested.

---

## Method 1: Quick start on your phone

*For golfers using the regular ChatGPT app on iPhone or Android.*

**You do not need to install Python, FFmpeg, GitHub or Codex on your phone.** For a one-off run, try the workflow in a regular ChatGPT conversation with file uploads, code execution and image inspection available. ChatGPT performs the processing in its own environment, not on your phone.

1. In your phone's Photos or Gallery app, trim your swing video to one complete swing, including address and finish. Save the trimmed copy.
2. Open the ChatGPT app and start a new text chat. Tap the **+** button to attach the video. If the photo picker does not allow videos, save the clip to Files (on iPhone, Photos → Share → Save to Files) and attach it using the file picker instead.
3. Copy and paste this prompt into the same chat:

```text
Use the golf-p-positions workflow from:
https://github.com/BigSwingTempo/golf-p-positions

Read the skill instructions and Python script. Use code execution
to extract the actual frames from my attached swing video and create
numbered contact sheets. Visually inspect the frames and identify
P1 through P10, checking adjacent frames when necessary.

Export all 10 positions as individual JPEGs with consistent framing,
3x upscaling and sharpening. Also make a two-column, five-row vertical
collage with only P1–P10 labels.

Use the skill's required mobile delivery mode. Execute the image
display step in a user-visible Python notebook using Pillow and
IPython.display.display, not a private analysis or shell tool.
Start by rendering P1 alone at a display-friendly size (820 px
wide or smaller). Check that the tool returned an actual image.
Then render P2–P10 individually in small batches, followed by
the collage (max 2052 px tall). Retry any missing image outputs
individually at a smaller size. Preserve the full-resolution files.

Do not finish with only links, a table, Markdown images or a ZIP.
I need the actual rendered photos in the conversation so I can
tap or hold them to save to Photos. If visible rendering is not
supported in this session, say so rather than claiming success.
Provide full-resolution file links separately as a backup.
Do not generate or recreate swing images. Flag approximate positions.
```

4. ChatGPT should render all ten individual photos followed by the collage directly in the conversation, not merely give you file links. Review the selected checkpoints. If a position looks wrong, ask ChatGPT to inspect neighboring frames and update the selection.
5. Tap an image to enlarge it, then press and hold or use the share menu to save it to Photos/Gallery if supported by your app. If that option is unavailable, open the JPEG file link, then use your phone's share menu to save the image. On iPhone, saving the JPEG to Files first and then choosing Share → Save Image is a fallback.

**If you only see download links instead of photos**, paste this recovery prompt into the same conversation (no need to upload the video again):

```text
Do not reprocess my video. Use the existing exported JPEGs.
Run user-visible Python code execution with Pillow and
IPython.display.display. Display P1 alone as an actual image
output, resized to at most 820 px wide. If it renders, display
P2–P10 in small separate batches and then the collage.
Retry missing images individually at smaller sizes. Do not
return another table of links. If the current chat cannot
emit visible image outputs, tell me explicitly.
```

This method worked in the original iPhone experiment. However, the ChatGPT client controls whether tool-generated images are shown and whether its save menu supports Photos. A prompt cannot force that client behavior. Rendered previews may also be smaller than the original files.

### If ChatGPT cannot open the GitHub link

Download the [repository ZIP](https://github.com/BigSwingTempo/golf-p-positions/archive/refs/heads/main.zip) to your phone and attach it alongside the video in the chat. Ask ChatGPT to open the archive, read `skills/golf-p-positions/SKILL.md` and use the bundled `scripts/swing.py` (relative to the skill folder). Review the source before running third-party code. If the chat cannot open ZIP archives, extract it on your phone and attach `SKILL.md` and `swing.py` separately, subject to upload limits.

### If the workflow is unavailable on your phone

- Video attachments, code execution, repository access, and available dependencies vary by plan, account, app version and tools. A video being attachable does not guarantee that it can be decoded by the chat's tools. If necessary, try the same workflow in a supported browser or in Codex with an environment that has FFmpeg and Pillow. Do not accept AI-generated replacement frames.
- This is a prompt-based use of the workflow, not permanent skill installation in ordinary ChatGPT. For accounts that support installing custom ChatGPT skills, see [OpenAI's skill installation instructions](https://help.openai.com/en/articles/20001066-skills-in-chatgpt). For a reusable development workflow, jump to [Method 2](#method-2-install-and-run-with-codex-on-your-computer).
- The original workflow and direct image-saving approach were used on an iPhone. This GitHub-link/ZIP quick start has not been independently tested on a new account, every plan, or Android. The model must actually inspect the extracted frames for this to work.

For current video attachment guidance, see [OpenAI's image and video upload FAQ](https://help.openai.com/en/articles/8400551-chatgpt-image-inputs-faq).

---

## Method 2: Install and run with Codex on your computer

*For users who want the full, reusable Codex skill on a Mac, Windows or Linux computer (or a compatible development environment).*

This is a separate option from the mobile quick start. You do not need to complete Method 1 first. Grok Build and Claude Code users can follow Methods 3 and 4 instead. Installing the skill gives Codex reusable instructions and the actual Python processing scripts; you can inspect the implementation, customize the output and run it repeatedly.

### Quick start: let Codex set it up for you

Already have Codex installed? Open a local workspace, attach a short video of one complete swing if supported (or provide its local file path), and paste the prompt below. Replace `<path-to-video>` with your video path if you have not attached it. You do not need to clone the repository or run the installation commands yourself.

```text
Set up and run the golf-p-positions skill from:
https://github.com/BigSwingTempo/golf-p-positions

Download or clone the repository, review the skill and its script,
and install the entire skills/golf-p-positions folder into
.agents/skills/golf-p-positions in my current project, including scripts/swing.py.
Do not overwrite an existing installation without asking me.

Check that Python 3, Pillow, FFmpeg and FFprobe are available.
Install missing dependencies using the appropriate method for
my operating system, requesting permission when required.

Use the installed skill ($golf-p-positions) to process my attached
swing video, or this local video: <path-to-video>.
If I haven't provided a video yet, ask me for its location.

Follow SKILL.md and use the bundled Python script. Extract actual
video frames, generate numbered contact sheets, visually inspect
them and nearby frames, and select P1 through P10 in order.
Export ten individual JPEGs with consistent framing, 3x upscaling
and sharpening, plus a labeled two-column, five-row vertical collage.

Use fresh output directories and leave my original video unchanged.
Give me the local paths to all ten photos and the collage.
Do not generate replacement images. Flag approximate positions.
If the skill is not discovered in the current session, read the
installed SKILL.md and run its bundled script directly if possible.
If you cannot access the video, inspect images, or execute the
required tools, explain the blocker instead of guessing.
```

Review any requested permissions before approving them. A local, vision-capable agent with shell and file access is required. If installation is blocked by your environment, use the manual setup below. These prompts are intended to automate setup and extraction; the complete one-prompt flow has not been independently tested on every platform.

### Manual setup

### Step 1: Requirements and dependencies

- Codex or another compatible agent with image inspection and command execution.
- Python 3, Pillow, FFmpeg and FFprobe available in the environment where the agent runs.
- A short MP4 or MOV containing one complete swing, preferably filmed with a stationary camera and the full golfer and club visible.

Install Python dependencies from this repository:

```sh
python -m pip install -r requirements.txt
```

Install FFmpeg using your operating system's package manager if needed, and check `ffmpeg -version` and `ffprobe -version`.

### Step 2: Install the skill in Codex

Copy the `skills/golf-p-positions` folder into your project's `.agents/skills/` directory, or into `~/.agents/skills/` for reuse across projects. Restart or refresh Codex if it does not discover the skill. You can also ask Codex's `$skill-installer` to install from this folder:

```text
$skill-installer https://github.com/BigSwingTempo/golf-p-positions/tree/main/skills/golf-p-positions
```

### Step 3: Run the skill

Then attach or provide the path to a swing video and ask Codex:

```text
$golf-p-positions Extract all 10 P positions from my golf swing video.
Return individual enhanced JPEGs and a vertical P1–P10 collage.
```

---

## Method 3: Grok Build

*For desktop Grok Build users, not the regular Grok chat app or an X reply bot.*

### Quick start: let Grok Build set it up for you

Already have Grok Build installed? Open a local workspace, attach a short video of one complete swing if supported (or provide its local file path), and paste the prompt below. Replace `<path-to-video>` with your video path if you have not attached it. You do not need to clone the repository or run the installation commands yourself.

```text
Set up and run the golf-p-positions skill from:
https://github.com/BigSwingTempo/golf-p-positions

Download or clone the repository, review the skill and its script,
and install the entire skills/golf-p-positions folder into
.grok/skills/golf-p-positions in my current project, including scripts/swing.py.
Do not overwrite an existing installation without asking me.

Check that Python 3, Pillow, FFmpeg and FFprobe are available.
Install missing dependencies using the appropriate method for
my operating system, requesting permission when required.

Use the installed skill (/golf-p-positions) to process my attached
swing video, or this local video: <path-to-video>.
If I haven't provided a video yet, ask me for its location.

Follow SKILL.md and use the bundled Python script. Extract actual
video frames, generate numbered contact sheets, visually inspect
them and nearby frames, and select P1 through P10 in order.
Export ten individual JPEGs with consistent framing, 3x upscaling
and sharpening, plus a labeled two-column, five-row vertical collage.

Use fresh output directories and leave my original video unchanged.
Give me the local paths to all ten photos and the collage.
Do not generate replacement images. Flag approximate positions.
If the skill is not discovered in the current session, read the
installed SKILL.md and run its bundled script directly if possible.
If you cannot access the video, inspect images, or execute the
required tools, explain the blocker instead of guessing.
```

Review any requested permissions before approving them. A local, vision-capable agent with shell and file access is required. If installation is blocked by your environment, use the manual setup below. These prompts are intended to automate setup and extraction; the complete one-prompt flow has not been independently tested on every platform.

### Manual setup

1. Install [Grok Build](https://grok.com/product/build) and sign in. Install Python 3, Pillow, FFmpeg and FFprobe in the environment where Grok executes commands (see [Method 2 requirements](#step-1-requirements-and-dependencies)).
2. Clone this repository or download and extract its ZIP. From the repository root, copy the **entire** `skills/golf-p-positions` folder (including `scripts/swing.py`) into `~/.grok/skills/` for personal use, or into `.grok/skills/` in the project where you want to use it.

   macOS/Linux example, run from the cloned repository root:

   ```sh
   python -m pip install -r requirements.txt
   mkdir -p ~/.grok/skills
   cp -R skills/golf-p-positions ~/.grok/skills/
   ```

   On Windows, copy the folder using File Explorer or PowerShell into `.grok/skills/` in your project. Confirm the final path ends in `golf-p-positions/SKILL.md` and that `scripts/swing.py` is alongside it in the skill folder.

3. Open Grok Build in the workspace containing your swing video. Confirm the skill is listed in the slash-command menu (or run `grok inspect` from the terminal). Restart if necessary.
4. Invoke the skill at the Grok Build prompt:

   ```text
   /golf-p-positions Extract P1–P10 from /path/to/swing.mp4.
   Inspect the numbered contact sheets and adjacent frames visually,
   then return the ten enhanced JPEGs and vertical collage.
   ```

Allow the necessary local file, shell and image-inspection tools when prompted, after reviewing the code. The agent must actually see the contact-sheet images; a text-only session is not sufficient. Outputs are ordinary local JPEGs and a manifest, not the ChatGPT mobile image-rendering flow.

See the [official Grok Build skill guide](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-pager/docs/user-guide/08-skills.md).

---

## Method 4: Claude Code

*For desktop Claude Code users, not the regular Claude mobile chat app.*

### Quick start: let Claude Code set it up for you

Already have Claude Code installed? Open a local workspace, attach a short video of one complete swing if supported (or provide its local file path), and paste the prompt below. Replace `<path-to-video>` with your video path if you have not attached it. You do not need to clone the repository or run the installation commands yourself.

```text
Set up and run the golf-p-positions skill from:
https://github.com/BigSwingTempo/golf-p-positions

Download or clone the repository, review the skill and its script,
and install the entire skills/golf-p-positions folder into
.claude/skills/golf-p-positions in my current project, including scripts/swing.py.
Do not overwrite an existing installation without asking me.

Check that Python 3, Pillow, FFmpeg and FFprobe are available.
Install missing dependencies using the appropriate method for
my operating system, requesting permission when required.

Use the installed skill (/golf-p-positions) to process my attached
swing video, or this local video: <path-to-video>.
If I haven't provided a video yet, ask me for its location.

Follow SKILL.md and use the bundled Python script. Extract actual
video frames, generate numbered contact sheets, visually inspect
them and nearby frames, and select P1 through P10 in order.
Export ten individual JPEGs with consistent framing, 3x upscaling
and sharpening, plus a labeled two-column, five-row vertical collage.

Use fresh output directories and leave my original video unchanged.
Give me the local paths to all ten photos and the collage.
Do not generate replacement images. Flag approximate positions.
If the skill is not discovered in the current session, read the
installed SKILL.md and run its bundled script directly if possible.
If you cannot access the video, inspect images, or execute the
required tools, explain the blocker instead of guessing.
```

Review any requested permissions before approving them. A local, vision-capable agent with shell and file access is required. If installation is blocked by your environment, use the manual setup below. These prompts are intended to automate setup and extraction; the complete one-prompt flow has not been independently tested on every platform.

### Manual setup

1. Install [Claude Code](https://code.claude.com/docs/en/quickstart) and sign in. Install Python 3, Pillow, FFmpeg and FFprobe as in [Method 2 requirements](#step-1-requirements-and-dependencies).
2. Clone or download this repository. From its root, copy the **entire** `skills/golf-p-positions` folder into `~/.claude/skills/` for personal use, or into `.claude/skills/` in the project where you want to use it.

   macOS/Linux example:

   ```sh
   python -m pip install -r requirements.txt
   mkdir -p ~/.claude/skills
   cp -R skills/golf-p-positions ~/.claude/skills/
   ```

   On Windows, copy the folder using File Explorer or PowerShell into your project's `.claude/skills/` folder. Keep the bundled script and `SKILL.md` together.

3. Launch Claude Code from the workspace containing your swing video. Confirm `/golf-p-positions` is available in the slash menu. If needed, restart the session.
4. At the Claude Code prompt, run:

   ```text
   /golf-p-positions Extract P1–P10 from /path/to/swing.mp4.
   Inspect the numbered contact sheets and adjacent frames visually,
   then return the ten enhanced JPEGs and vertical collage.
   ```

Approve required file and command permissions after reviewing the code. Use a vision-capable session, and have Claude open the extracted contact sheets rather than attempt to interpret the video directly. Open the exported JPEGs from the local output directory.

See the [official Claude Code skills documentation](https://code.claude.com/docs/en/skills).

---

## Advanced: Run the scripts manually

From the repository root:

```sh
python skills/golf-p-positions/scripts/swing.py prepare swing.mp4 work
```

Inspect the numbered contact sheets in `work/`. The agent (or a human) must identify the ten checkpoints and write the selected **1-based** frame indices to `work/selections.json`. The selections must contain P1 through P10 in chronological order. See [SKILL.md](skills/golf-p-positions/SKILL.md) for the definitions and JSON schema.

```sh
python skills/golf-p-positions/scripts/swing.py export work work/selections.json output
```

Use fresh working/output directories for each run. Optional flags include `--crop LEFT TOP RIGHT BOTTOM`, `--scale`, `--grid-tile-width`, and `--square-grid`. Use a common crop only when the golfer and club remain visible in all ten frames.

---

## How the workflow works

1. Decode the video into numbered frames with FFmpeg.
2. Generate contact sheets with Python and Pillow.
3. Have the agent inspect the images and select the closest frame to each checkpoint, P1–P10.
4. Validate the selected indices and apply consistent framing.
5. Upscale each image 3× in each dimension using Lanczos resampling and apply moderate sharpening.
6. Export ten individual JPEGs, a vertical labeled collage, and a selection manifest.

![Engineering workflow](docs/workflow.svg)

The optional viewpoint-normalization experiment shown in the diagram is **not included** in the skill.

## Outputs

- `P01.jpg` through `P10.jpg` — individual enhanced photos
- `P1-P10.jpg` — labeled two-column, five-row collage
- `selection_manifest.json` — frame indices, timestamps when available, and output dimensions

## Limitations

- This is a proof of concept, not a validated biomechanical measurement system. Visual frame selection may be wrong, particularly near impact or when the club is blurred or obscured.
- It does not automatically trim a long recording or distinguish practice swings. Trim the recording to a single swing first.
- Upscaling increases pixel count, not the original captured detail.
- This preserves the captured camera angle; it does not perform 3D reconstruction or viewpoint correction.
- The tall collage may be cropped in X's timeline preview. Open the image to view the complete sequence.
- Use videos you have permission to process and share. The example images are extracted frames; the original source video is not included.

The deterministic pipeline has been tested on the original 58-frame experiment. Independent model accuracy on new clips and across camera angles has not been benchmarked.

## Feedback

If you try it, share your results with Big Swing Tempo or open an issue. Please do not upload footage without permission.

## License

Released under the [MIT License](LICENSE). You may use, modify and redistribute the software, including commercially, provided the copyright and license notices are retained. The license does not grant rights to third-party swing videos or images.
