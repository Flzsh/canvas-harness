# Permission and data disclosure worksheet

These explanations describe the public extension. The publisher must confirm the final package and the current store questions before certifying the answers.

## Single purpose

Organize a signed-in student's Canvas coursework in a customizable study workspace, with course updates, assignments, reading materials and optional study tools alongside it.

## Permissions

| Permission | Reason |
| --- | --- |
| `storage` | Save account-separated Canvas caches, settings, local plans, completion marks, bookmarks, GPA preferences and user-imported artwork on the device. When the student turns on My other computers, a copy of their own plans is also kept in the browser's sync storage, with their browser account. |
| `unlimitedStorage` | Lift the browser's default 10 MB extension storage limit so account caches, artwork and notes for several Canvas accounts fit on the device. It sends nothing. |
| `offscreen` | Use a local offscreen document to extract text from PDFs selected for AI context. The packaged PDF parser performs this work locally; the same local document validates bounded inline pack media. |
| `https://*.instructure.com/*` | Render the workspace on supported Canvas sites and read coursework through the signed-in site's APIs. Different schools use different Canvas subdomains. The extension does not require the publisher's school. |
| `alarms` | Wake the background worker, which the browser pauses: for the download of a theme the student chose in the Market; with Deadline alerts on, for the next alert and a look at the saved work every half hour; with My other computers on, for a copy that still has to be sent; with AI help on, for an unfinished AI help run. With none of these on or unfinished, no alarm is kept. |
| `notifications` (optional) | Show a deadline alert. The browser asks for it when the student turns on Deadline alerts in the popup, and without it no alert is shown. Just before an alert the background worker asks the student's own Canvas whether that one piece of work is handed in and when it is due. An alert names the work, its course and the due time, never points or grades; while Screen sharing covers course names, the course is left out. |
| `scripting` | Load only the selected packaged modules on supported Canvas pages, and into a Split pane (a same-site Canvas frame the extension made and checked); let the popup's Theme change the open Canvas page at once; with AI help on, put its message into the AI website the student chose, only after that site's own host permission is granted. |
| Optional AI host access | Grant access to the specific provider selected by the user. No permission to all websites is requested. |
| Optional `https://flzsh.github.io/*` | Asked on the Market click. Download chosen data packs, check their SHA-256 hashes, and report only public catalogue pack IDs for installed-state labels. No Canvas information or local-file IDs are sent. |
| Optional `https://*/*` (one exact site at a time) | Some schools run Canvas on their own address instead of `*.instructure.com`. When a student enters that address in the popup, the extension requests access to that exact origin only (for example `https://canvas.school.edu/*`) and registers its Canvas scripts there. Nothing runs on that site until the student allows it, and only on Canvas pages. The same optional permission is asked for one exact site when the student opens a PDF link on another website in the reader and presses Allow, and, with AI help on, when they save an API address of their own. It is never requested for all websites. |

List the exact optional provider origins from `extension/manifest.json` in the store form if required. Provider permission is requested when the user chooses the corresponding handoff, not to collect general browsing activity.

## Data handling

- **Website content:** course names, assignment instructions and deadlines, announcements, selected messages, course files, and PDF text may be read to display coursework. The words of pages, instructions, announcements and discussion prompts are kept on the device so Course search can find them; discussion replies are not. With AI help on, the selected content and the question are sent to the chosen AI provider when the student presses Send or an AI help button, and, only after choosing Every day, a summary of the coursework is sent by itself.
- **Personally identifiable information:** Canvas account identifiers and names can be processed for account separation and greetings. Coursework, user-authored questions, messages or files may themselves contain names or other identifying details. Do not promise automatic removal of such information.
- **Grades:** the extension can process course scores locally for the optional grade view and GPA estimates. AI help sends no scores or course grades unless the student turns on Show grades, and for Ask your AI also Let the AI see my grades. A user may independently type sensitive information into a question or select a document containing it.
- **Authentication:** Canvas and AI websites use their existing browser sessions. Canvas Harness does not collect passwords or session cookies. An API key the student enters is kept on the device and sent only to the AI address it belongs to.
- **Calendar feed address:** when the Calendar feed buttons are shown, the address of the signed-in user's own Canvas calendar feed is read from Canvas. It is kept in memory on the open page, copied to the clipboard on the user's press, and on an Apple device handed to the system calendar on the user's press. It is not stored and not transmitted by the extension.
- **Copy between the student's computers:** off until the student turns on My other computers. Then their own tasks, done marks, plans, notes, checklists, saved materials, course names, colors and order, review cards, GPA choices and pretend assignments are kept in the browser's sync storage under their own browser account. Canvas's grades, pages and files are not part of it, and nothing of it reaches the publisher. Turned off, that computer reads and sends nothing more; what was last agreed on stays in its own storage.
- **Local preferences and activity:** bookmarks, completion marks, notes and layout choices are stored to implement visible features. There is no analytics service or general browsing-history collection.
- **Third-party websites:** AI providers receive the selected question and context when inserted into their pages, even if automatic submission is off. Desmos receives normal website requests when opened. These providers apply their own privacy practices.
- **Developer receipt:** there is no Canvas Harness backend collecting the above content for Flzsh. This does not eliminate the need to disclose optional transfers to providers or local handling of user data.

Map these facts to the stores' current categories. Website content and potential identifying information require particular attention. Do not declare health, finance, location, or browsing-history collection merely because a document could theoretically mention them; follow the store's definitions and the extension's actual operations. Do not declare that no data is handled.

## Remote code and permitted customization

The extension's executable JavaScript and PDF parser ship in the package. It does not download scripts as extension logic. SVG uploads are validated data rendered as images; script handlers, external references and unsafe markup are rejected. It does not support installing arbitrary executable plugins or userscripts.

Desmos is an external website in an isolated frame. AI chats open as external provider pages. Disclose those website integrations in reviewer notes; do not claim the entire product runs offline.

## Certifications

The intended uses are limited to the described coursework and optional study features. No selling user data, advertising use, creditworthiness decisions or unrelated analytics are implemented. The publisher must review the exact certification wording before agreeing to it.

Policy URL: https://github.com/Flzsh/canvas-harness/blob/main/PRIVACY.md

Use your own picture or short video as a banner, framed the way you want. Pictures and videos are processed and kept in the browser; nothing is uploaded. Framing and media can travel in user-exported kits and backups. Lite retains the data without loading media playback.
