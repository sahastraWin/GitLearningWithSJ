<div align="center">

<a href="#run-it-locally">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/map-night.png">
    <img src="docs/images/map-day.png" alt="The GitLearningWithSJ home page: a metro map with five coloured lines and 21 lesson stations" width="100%">
  </picture>
</a>

<br><br>

# GitLearningWithSJ

**Git is not memorization. It is understanding the graph.**

An animated way to learn Git, GitHub and other version control systems.<br>
Branches are metro lines, commits are stations, and `HEAD` is the train.

![Next.js](https://img.shields.io/badge/Next.js_16-14212b?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-14212b?style=flat-square&logo=react&logoColor=5cabff)
![TypeScript](https://img.shields.io/badge/TypeScript-14212b?style=flat-square&logo=typescript&logoColor=5cabff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-14212b?style=flat-square&logo=tailwindcss&logoColor=45cfe0)
![GSAP](https://img.shields.io/badge/GSAP-14212b?style=flat-square&logo=greensock&logoColor=3fcf9b)

[Run it](#run-it-locally) · [The five lines](#the-five-lines) · [How it works](#how-it-works) · [Contribute](#contribute)

</div>

<br>

## Watch a rebase happen

![A rebase, animated: two feature commits are replayed after main with new hashes, the originals fade, and main fast-forwards into a straight line](docs/images/rebase.gif)

Nothing in that graph is drawn by hand. The commands run through a small Git engine in your browser, and the graph is whatever the repository becomes. No login, no sign-up, and nothing touches your computer.

## Run it locally

You need [Node.js](https://nodejs.org) 20.9 or newer.

```bash
git clone https://github.com/sahastraWin/GitLearningWithSJ.git
cd GitLearningWithSJ
npm install
npm run build
npm start
```

Open **http://localhost:3000** and take the first train.

> [!TIP]
> Editing the code? Use `npm run dev` instead. It updates the page as you save, but compiles each page on its first visit.

## The five lines

| Line | Stations |
| :-- | :-- |
| 🔴 **Foundations** | Why VCS · Three areas · Inside a commit · .gitignore |
| 🔵 **Branching** | Branches and HEAD · Merging · Conflicts · Rebase · Interactive rebase |
| 🟢 **Remotes** | Clone, fetch, pull, push · Push rejected · Pull requests |
| 🟠 **Rescue** | Restore and amend · Reset · Revert · Reflog · Stash, cherry-pick, tag · Bisect |
| 🟣 **Teams** | Branching strategies · Hooks and CI/CD · Leaked secrets |

Every lesson moves one step at a time, and ends with the points worth remembering, a common mistake, a question to check yourself and an interview answer.

## Look around

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/playground.png" alt="The playground: a terminal beside a live commit graph, showing a merge conflict">
      <br><strong>Playground</strong><br>
      A terminal wired to a live graph. Undo anything, edit files, and solve seven rescue challenges.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/lesson.png" alt="The merge conflicts lesson in the Blueprint theme">
      <br><strong>Lessons</strong><br>
      Use Next, the arrow keys or autoplay. Continue any repository lesson in the playground.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/compare.png" alt="The compare page: Git keeps committing with no network">
      <br><strong>Compare</strong><br>
      Git, Mercurial, Jujutsu, Subversion and Perforce. Cut the network and see who can still work.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/map-blueprint.png" alt="The home page in the Blueprint theme">
      <br><strong>Three themes</strong><br>
      Day, Night and Blueprint. Your theme and progress stay in your browser.
    </td>
  </tr>
</table>

There is also a searchable **cheat sheet** that warns you about every command that can lose work.

## How it works

```mermaid
flowchart LR
    A["Command<br/><code>git rebase main</code>"] --> B["Engine<br/>objects, refs, index"]
    B --> C["Layout<br/>commits to stations"]
    C --> D["Animated graph"]
    B --> E["Terminal output"]
```

The engine builds real blob, tree and commit objects and hashes them with SHA-1, so its commit IDs match real Git byte for byte. It handles three-way merges, conflicts, rebase, cherry-pick, revert, reset, stash, reflog and a simulated remote.

```
src/
├─ lib/git/       the engine, merge algorithm and graph layout
├─ content/       lessons, challenges, cheat sheet and comparisons
├─ components/    graph, repository stage, lesson player, playground
└─ app/           pages and theme tokens
docs/             screenshots and the original notes
```

### Checked against the real thing

```bash
npm test
```

The tests run 46 command sequences through both the engine and your installed `git`, then compare history, trees, refs, status and files. Every lesson is replayed and every challenge is solved, too.

> [!NOTE]
> The simulator covers everyday Git, not all of it. Interactive rebase and bisect are visual lessons rather than terminal commands.

## Contribute

Found a typo, or want to add a station? Lessons are plain data in [`src/content/lessons.ts`](src/content/lessons.ts): a title, some text, and the commands to run. The graph draws itself.

```bash
git switch -c feature/my-station
npm test
git commit -am "feat: add my station"
```

Then push the branch and open a pull request. The green line has a lesson on that.

<br>

<div align="center">

Made by **Sahastrajeet Hardaha** from [these notes](docs/gitNotesBySJ.docx).<br>
If it helped Git click for you, leave a ⭐

</div>
