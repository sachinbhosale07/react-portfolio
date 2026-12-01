// Keep the old GitHub Pages entry point working after the move to the root URL.
// Run after the normal build so previously shared files (such as the resume)
// remain available at their original paths.
const fs = require('node:fs');
const path = require('node:path');

const destination = 'https://sachinbhosale07.github.io/';
const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Sachin Bhosale — Portfolio</title>
    <link rel="canonical" href="${destination}">
    <script>window.location.replace(${JSON.stringify(destination)} + window.location.search + window.location.hash);</script>
    <meta http-equiv="refresh" content="0; url=${destination}">
  </head>
  <body>
    <p>Sachin Bhosale's portfolio has moved to <a href="${destination}">${destination}</a>.</p>
  </body>
</html>
`;

fs.writeFileSync(path.join(__dirname, '..', 'build', 'index.html'), html);
console.log('Prepared legacy portfolio redirect to ' + destination);
