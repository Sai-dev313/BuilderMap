# ShowMeEmbarko: concept

> **"From space, India glows at night. This map glows with builders."**
> Every student in #DeployWithEmbarko, on one live map of India.

## 1. The idea in one line
A live night-sky map of India where every college in the Embarko Student Challenge is a point of light. The more students who registered from a college, the brighter it glows. Anyone can find their college, see where it ranks, and share it.

## 2. Why it wins
| Judging criterion | How ShowMeEmbarko answers it |
|---|---|
| Original idea | It's the only entry about the challenge itself. Nothing among the 272 live apps is close. |
| First screen that wows | The screen starts black, then India lights up college by college while the counter races to 8,629. |
| Works on phone | Designed for a phone screen first. It's built on 2D canvas, not heavy 3D, so it runs smoothly on budget Android phones. |
| Shows Embarko | It *has* to run on Embarko: a Node server plus a scheduled refresh job every 15 minutes. The "how I hosted it" part of the video tells itself. |
| Reach | Every registrant has a reason to open it, find their college and share it. College rivalry gets people sharing. |
| Referrals (20%) | When a college has no light yet, the page says "Put it on the map" and links to the challenge with **your** referral link. |

## 3. What the user sees (mobile-first)

**Screen 1, Ignition (first 3 seconds)**
- A black screen and a thin outline of India.
- Lights bloom across the country, big colleges first, glowing like city lights at night.
- The counters count up: **8,629 builders · 982 apps · 623 posts · 382+ colleges**.
- Line: *"Every student in this challenge is on this map. Find yours."*
- A big search box: **"Search your college"**.

**Screen 2, Live map**
- Three light colours, one per stage:
  - 🟡 warm gold = registered
  - 🟢 green = submitted an app
  - 🩷 magenta = posted a video
- Toggle between them, or watch all three at once. A college "levels up" its colour as its students move through the stages.
- **Live ticker** along the bottom, from Embarko's activity feed: *"Ameya B. just registered · 2 min ago"*. This makes the page feel alive.
- Pinch to zoom, tap a state.

**Screen 3, State view (after tapping a state)**
- The map zooms into the state, and its colleges become a ranked list.
- **State Wars** banner: the state's national rank (*"Madhya Pradesh is #2 in India"*).

**Screen 4, College page (from search or a tap)**
- The camera flies into the college's dot.
- **College card:**
  - builders, apps submitted, posts
  - rank in India and rank in its state
  - submission rate, for example 31% shipped
- Students listed by first name and last initial, exactly as Embarko shows them, with a ✓ for those who submitted.
- **Apps from this college:** links to the live embarko.app projects its students submitted. Discovering what others built is real value. Apps submitted under many different names (copies) are left out.
- **Share button:** downloads a vertical card ("LPU · 183 builders · #1 in Punjab · showmeembarko.embarko.app") and opens WhatsApp or Instagram.
- Deep link: `showmeembarko.embarko.app/c/lpu`.

**Screen 5, Leaderboards**
- Top colleges, top states, and fastest-growing colleges today.
- A world toggle for the roughly 90 international builders.

**Footer:** *"Built with Claude · Hosted on Embarko · Data refreshes every 15 min"*, plus a short note on where the data comes from and how fresh it is.

## 4. Look and feel
- **Not** the dark-neon startup look that 80% of entries use.
- The look is a **NASA night-lights photo of India**: deep navy-black, warm sodium-gold glow, soft bloom, faint state borders.
- Type: an elegant serif for headlines, a clean sans for body text, and tabular monospace for numbers.
- Motion: slow, cinematic, like a camera drifting over a dark country. Lights "breathe".
- Map: **official India boundaries**, including all of Jammu & Kashmir and Ladakh. Indian viewers notice a wrong map immediately.

## 5. How it works
```
embarko.ai public APIs ──(every 15 min, Embarko cron)──▶ ShowMeEmbarko Node server
   /api/challenge/leaderboard   (5.1k people, college, status)       │  caches a snapshot
   /api/challenge/community     (982 submissions, city, app URL)     │  college → city/state lookup
   /api/challenge/activity      (live registrations)                 │  serves /data.json
                                                                     ▼
                                            Browser: D3-geo + Canvas glow map
```
- **Why a server:** Embarko's API blocks requests from other websites, so a browser can't fetch it directly. Our server fetches it, which also keeps our load on Embarko low.
- **College lookup:** about 2,700 messy college spellings ("lpu", "svvv", full names) are mapped to college, city, state and coordinates. Target: at least 85% of students placed. The rest are counted as "unplaced", and new spellings are matched by keyword.
- **Fallback:** if the API fails, the server serves the last good snapshot. A copy of that snapshot is also bundled with the app.
- **Privacy:** names appear only as Embarko already shows them publicly. No contact details are ever used.

## 6. Video (40 to 90 seconds, vertical)
1. **0–3 s, hook:** a black screen, then India lights up. *"8,629 students joined this challenge. I put every one of them on a map."*
2. **3–15 s:** search your own college, fly in, your name appears.
3. **15–30 s:** State Wars, college rivalry, the live ticker.
4. **30–50 s, how it's hosted:** *"I built it with Claude and typed 'put this on Embarko'. It's live, and Embarko re-checks the data every 15 minutes on its own."* Show the Embarko dashboard and cron history.
5. **50–60 s:** *"Find your college at showmeembarko.embarko.app #DeployWithEmbarko"*.

Post it on YouTube Shorts, Instagram Reels and X, which gives the maximum entry points. Then write about it on Medium (+10) and LinkedIn, X and Reddit (+5 each).

## 7. Plan (submissions close 30 Nov, 4 PM IST)
| Day | Work |
|---|---|
| 24 Nov | Concept locked. Build the data server and the college lookup. |
| 25 Nov | Map and glow engine, Ignition intro, colour layers |
| 26 Nov | State view, college pages, search, share card, live ticker |
| 27 Nov | Deploy to Embarko with cron. Phone testing and polish. |
| 28 Nov | Record the video and post on all 3 platforms |
| 29 Nov | Write-ups (Medium, LinkedIn, Reddit). **Submit.** |
| 30 Nov | Buffer only |
