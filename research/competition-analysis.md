# Embarko Student Challenge: competition analysis (24 Nov 2026)

Sources: the live JSON APIs behind embarko.ai (`/api/challenge/leaderboard` and `/api/challenge/community?page=N`), plus a crawl of every submitted app.

## How scoring actually works
- Final score = **80% judged** (app + video, which includes reach) + **20% referral points**.
- The "provisional" leaderboard shows **only** entry points and referral points. `website`, `video` and `reach` are `null` for all 5,076 registrants, so **nobody has a quality score yet**.
- Entry points: 1 post = 100, 2 posts = 150, 3 posts = 200. This suggests 50 for submitting plus 50 per platform (YouTube, Instagram, X). **Posting on all 3 platforms gives the maximum.**
- App judging criteria: looks, original idea ("original beats another to-do app"), works on phone.
- Video judging criteria: hook in the first 3 seconds, easy to follow, storytelling, shows Embarko. Length 40 s to 3 min, vertical. Show the embarko.app link and end with #DeployWithEmbarko.
- Bonus points for writing about Embarko: Medium +10; LinkedIn, X and Reddit +5 each. Use both #embarko.ai and #DeployWithEmbarko.

## The field
- 5,076 registered, 982 submissions, 179 still waiting.
- **484 of the 982 submissions point to someone else's app or a placeholder:** darsana.embarko.app (293), devscript.embarko.app (180, an HTML test page) and yourname.embarko.app (11). These will likely be disqualified as copied.
- There are 453 unique app URLs, and only **272 are live**. The other 181 return 404 or time out, probably deleted after 24 hours because nobody claimed them.
- Post platforms: YouTube 267, Instagram 247, X 109.
- Category counts (keyword match on the live apps): portfolio 44, "AI" tool 38, study/notes 31, game 31, fest/college 27, birthday 22, travel 15, typing game 11.
- Apps using rare tech: camera 3, 3D (three.js) 7, speech 8.

## The strongest entries (top tier)
FinShield AI, CivicMirror, Resume Roaster (3D), PhishMeNot, LEVEL//UP RPG OS, mycrew-travel, BhashaBridge, CodeReel, DopamineReceipt, Patchie, Sheru Bhai Aura Check. See `screenshots/`.

What they share: polished, dark, neon, SaaS-style landing pages and dashboards. They look good, but they look alike. **No one owns "jaw-drop in 3 seconds on a phone screen".**
