# rail

- From `rail.label`: The icon rail at the far left of the Canvas screen. Every item shows only an icon, so each string is both its accessible name and its tooltip.
- From `rail.artifacts.caption`: The word printed under the Artifacts icon in the 60px-wide rail, at 10px: about 5 full-width characters to a line. It is the same word as `rail.artifacts`, never a shorter synonym; when that word is longer than a line, put a \n where it splits most naturally and the caption takes two lines.
- From `rail.components.caption`: The word printed under the Components icon, under the same limits as `rail.artifacts.caption`: the same word as `rail.components`, split with a \n where it breaks most naturally when it is longer than a line.
- From `rail.components.none`: `{dir}` holds a folder path inside the project, such as src/components/ui, in Latin script.
- From `rail.components.empty.body`: shadcn/ui and components.json are a library's and a file's names; keep them in Latin script as written.
- From `rail.components.noPreview`: /preview/<name> is a URL pattern the agent types into the project; keep it in Latin script exactly as written.
