import { VERSION, CHANGES } from "../src/changelog.js";
console.log(`Version ${VERSION}\n`);
for (const [title, items] of Object.entries(CHANGES)) console.log(`${title}:\n${items.map(i => "- " + i).join("\n")}\n`);
