# QueryPlay

A static SQL visualization website with 58 examples, challenges, a personal practice database, and an animated database → result → application walkthrough.

## Run on Windows

Extract the ZIP. If Python is installed, double-click Start_Windows.bat to start the server and open the site. For manual setup, follow these steps. In the folder containing index.html, open PowerShell and run

    py -m http.server 8000 --bind 127.0.0.1

Open http://localhost:8000 in your browser. Use python instead of py on systems that use that command. Serving over HTTP is necessary for the SQLite worker. Double-clicking index.html may block the worker.

## Deploy on Vercel

Put the contents of QueryPlay in a GitHub repository. Import the repository into Vercel. Select the folder containing index.html as the root, use the Other preset, leave the build and install commands empty, and serve the root directory. No database, tokens or environment variables are needed. You can also upload this folder to any static host that serves JavaScript files.

## Try it

Open Studio → Add table. Name the table scores. Paste the following lines, including the first line.

    student,subject,marks
    Asha,SQL,85
    Ravi,Python,66
    Mira,SQL,93

Save the table and run

    SELECT student, marks
    FROM scores
    WHERE marks >= 80
    ORDER BY marks DESC;

Use Next or Play to see how the rows change. Switch between Table, Chart and App preview. The table displays up to 150 rows, the chart shows up to 40 and the app shows up to 50 cards. Click Result to see the entire final output. Filtering highlights matching rows and dims excluded ones in the table. The other views display only the matches.

## Tables and storage

Use Tables to query, edit, rename, delete or restore tables. Deletion moves a table to Trash. Undo immediately or restore from Trash later. Name collisions add a suffix. Permanent deletion has its own confirmation. Sample tables can be restored separately. Learn and Challenges use independent fixtures.

Data, Trash, query history, draft, progress and theme are stored in localStorage on the current browser and origin. This is not cloud storage. Clearing browser data removes them. Export important data first. CSV exports escape spreadsheet formulas. Import accepts CSV or tab-separated data, infers types, and treats blank cells and uppercase NULL as SQL null. Large files can exceed browser storage limits.

## Controls

- Ctrl+Enter runs SQL in the editor. Ctrl+K searches lessons.
- Outside the editor, P plays or pauses step advancement, R replays, and arrow keys change steps.
- Click the speed control to cycle through playback rates. Escape leaves expanded views.
- The initial Studio example uses music data. If you previously saved tables on this origin, use Manage tables & trash → Restore missing samples to add the tracks dataset. Open Lessons for guided examples.

## Development

Edit index.html, style.css, app.js, data.js, course.js and engine.js. Third-party dependencies and the Inter font are bundled locally with licenses in notices.txt. No npm installation or build is required. Run node verify.cjs from the project folder to smoke-test all exercise queries with Node.js.

SQLite runs in a disposable browser worker. Run one read-only SELECT, WITH or VALUES statement per request. Use Tables to change data. Limit each table and result to 5,000 rows. A ten-second timeout stops expensive queries. Step visualizations use logical intermediate queries, not a database execution trace. Complex expressions, CTEs and compound queries may combine or skip intermediate stages. Row motion illustrates data flow, not exact lineage for aggregates or joins. The introduction is a scripted illustration. Challenges compare ordered result values and column count with the example output, with a separate heading check for the alias exercise. This is a study aid, not an exhaustive SQL grader.
