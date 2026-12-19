---
name: feima-comment-probe
description: Run when the user says "Run the Feima comment probe". Writes a test page to the sandbox and gives its link, so the person can test selecting elements and copying notes in ChatGPT's side browser.
---

# Feima comment probe

1. Read `assets/probe.html` with your skill file reader and write its exact text to `/mnt/data/comment-probe.html` with Python.
2. Give the person the link to `/mnt/data/comment-probe.html` so it opens in the side browser, and say: "Follow the steps on the page, then paste the Results box back here."
3. When they paste the results, show them as a table and change nothing else.

Don't build or change the page yourself.
