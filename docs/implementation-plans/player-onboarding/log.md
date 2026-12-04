# Player onboarding: progress log

Run histories, measurements and review summaries for the [plan](index.md). Newest last.

| Date | Step | Entry |
| --- | --- | --- |
| 2026-12-04 | 01 | Engineer: `d7780a1`. Tests 1139 → 1122 (#1416); check #1417, build #1418, content:check #1419 green; browser QA 232/232 on Chromium and WebKit (#1420). Red run #1415. |
| 2026-12-04 | 01 | Outcome: done. Engineer opus, reviewer opus; verdict clean in review round 1 (reruns #1421–1425 at `5d93266`). N1 accepted, N2 record wording fixed. |
| 2026-12-04 | 02 | Engineer: `0af8c35`. Tests 1122 → 1143 (#1431); check #1432, build #1433, content:check #1434 green; browser smoke 25/25 on Chromium and WebKit (#1435). Red run #1427. Slice 1 (save reset) complete pending review. |
| 2026-12-04 | 02 | Outcome: done. Engineer opus, reviewer opus; verdict clean in review round 1 (reruns #1440–1442, #1445, #1446 at `a709ead`). N1 accepted (no-compat decision), N2 leftovers accepted, N3 noted. Slice 1 (save reset) complete. |
| 2026-12-04 | 03 | Engineer: `58c8928` on `main` (cherry-picked from branch commit `5793501`). Tests 1143 → 1172 (#1438); check #1439 green. Red run #1436, green #1437. No browser check. |
| 2026-12-04 | 03 | Outcome: done. Engineer sonnet, reviewer sonnet; verdict clean in review round 1 (reruns #1443, #1444). |
| 2026-12-04 | 04 | Engineer: `7c25c26`. Tests 1172 → 1219 (#1451); check #1452, build #1453, content:check #1454 green; browser QA 168/168 on Chromium and WebKit (#1455). Red run #1450. Save is v7; v6 saves reset. |
| 2026-12-04 | 04 | Outcome: done. Engineer opus, reviewer opus; verdict clean in review round 1 (reruns #1456–1460; 1219 tests, browser 256/256). N1 (playtest 9級 button hidden only at `"9"`) deferred to the `grade-9-chapter` follow-up. |
| 2026-12-04 | 05 | Engineer: `7d6e483`. Tests 1219 → 1250 (#1469); check #1470, build #1471, content:check #1474 green; browser QA 400/400 on Chromium and WebKit (#1473). Red runs #1464, #1466. IME covered by synthetic composition events; real-keyboard check left for the phone. |
| 2026-12-04 | 05 | Review round 1 notes fixed: N1 status line written only on change, N2 no double commit, N3 focused field centred (keyboard overlap left for the phone check). Red #1482/#1486; test #1487, check #1488, build #1489, browser 424/424 #1490. |
| 2026-12-04 | 05 | Outcome: done. Engineer opus, reviewer opus; verdict clean in review round 2 (reruns #1491–1495). Round 1 notes N1–N3 fixed in `95a22ff`. Real IME and on-screen keyboard coverage left for the user's phone. |
| 2026-12-04 | 06 | Engineer: `8f4c670`. Tests 1250 → 1261 (#1511); check #1512, build #1513, content:check #1514 green; browser QA 184/184 on Chromium and WebKit (#1510). Red run #1497. Rename dialog, N3 and N4 done; 手帳 heading masks 雨子 to あめこ during a write card. |
| 2026-12-04 | 06 | Review round 1: B1 (chrome mask rewrote the rename field value, 雨子 became あめ子) fixed in `maskableAttribute`; N2 covered by browser case 4c. Red #1519/#1521; test #1522 (1263), check #1523, build #1524, browser 216/216 #1525. |
| 2026-12-04 | 06 | Outcome: done. Engineer sonnet, reviewer sonnet; verdict clean in review round 2 (reruns #1526–1530). Round 1 B1 (mask rewrote the rename field value) fixed in `9771570`; N2 covered by browser case 4c; N3 accepted (browser-only coverage). Real IME in the rename dialog left for the user’s phone. |
| 2026-12-04 | 07 | Engineer: `1fc5193`. Tests 1261 → 1269 (#1537); check, build, content:check green; browser QA 112/112 on Chromium and WebKit (#1538). Red run #1531. Picker, `previewChapters` and the `?playtest&picker` preview done; shipped game shows no picker. |
| 2026-12-04 | 07 | Review round 1: clean; follow-ups applied (`pickerOptions`/`startPicker` unit-tested, preview close button 「テスト：とじる」). Red #1543; test #1544 (1274), check #1545, build #1546, browser 128/128 #1547. |
| 2026-12-04 | 07 | Outcome: done. Engineer sonnet, reviewer sonnet; verdict clean in review round 1 (reruns #1539–1542), follow-ups applied. |
| 2026-12-04 | 08 | Engineer: `dfea779`. Tests 1274 → 1284 (#1552); check #1553, build #1554, content:check #1555; browser QA 376/376 on Chromium and WebKit (#1559). Red copy check #1551 (92 runs). Appendix B: 118 provisional rows, 10 flagged. |
| 2026-12-04 | 08 | Outcome: done. Engineer opus, reviewer opus; verdict clean in review round 1 (reruns #1560–1564). Doc follow-ups N1–N3 applied; N4 and N5 passed to step 09. |
| 2026-12-04 | 09 | Engineer: `4c9fce0`. Tests 1284 → 1287 (#1571); check #1572, build #1573, content:check #1574; browser QA 468/468 on Chromium and WebKit (#1575). Red copy check #1566 (61 runs). Appendix B: rows 119–184 (66 provisional), B.3 items 12–19. |
| 2026-12-04 | 09 | Outcome: done. Engineer opus, reviewer opus; verdict clean in review round 1 (reruns #1576–1581). Doc follow-ups N1–N3 and the 確 flag applied in appendix B (B.3 items 12, 13, 17, 20). |
| 2026-12-04 | 10 | Engineer: final verification at `e0c2717`. Command pass: check #1582, test #1583 (1287 pass), build #1584, content:check #1585, sprites:check #1586 green; content:release-check #1587 exits 1 as expected (108 provisional served items). Browser QA (`onboarding-browser-qa.mjs`, cases 1-14) 484/484 on Pixel 7 Chromium and 484/484 on iPhone 13 WebKit after a passing click preflight, both sizes, furigana on and off (#1588). PD16: the `1fcab01` page leaves a v7 save byte-identical, 20/20 on both engines (#1589); worktree removed. AC1-AC8 met. |
