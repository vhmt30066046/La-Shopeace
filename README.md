# LA SHOPEACE

Shopping site built from the LA SHOPEACE architecture diagram. No build step.

## Run
1. Open this folder in VS Code (File > Open Folder).
2. Install the recommended extensions when prompted.
3. Right-click `index.html` and choose **Open with Live Server** (or just double-click `index.html`).
4. Press Shift+Alt+F in any file to format it.

Logins: `demo` / `demo123` (customer), `admin` / `admin123` (administrator).

## Structure
| File | Diagram layer |
|---|---|
| `index.html` | Interface |
| `css/style.css` | Interface styling |
| `js/utils.js` | Shared helpers |
| `js/dsa.js` | DSA integration points (merge sort, binary search, max heap, queue) |
| `js/data-layer.js` | Data access and storage (database, cache) |
| `js/app-logic.js` | API gateway, auth (hash map), cart (hash map + stack), graph, filter engine |
| `js/interface.js` | Views and auth dialog |
| `js/actions.js` | Actions routed through the gateway |
| `js/main.js` | Start-up |

Scripts load in the order listed in `index.html`; they share globals, so keep that order.
