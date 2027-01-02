const fs = require('node:fs');
const path = require('node:path');
const read = (name, encoding = 'utf8') => fs.readFileSync(path.join(__dirname, name), encoding);
function build() {
  const slots = {
    STYLE: read('style.css'),
    ART: 'data:image/svg+xml;base64,' + read('artwork/invite.svg', 'base64'),
    MOVIE: read('walkthrough.mp4', 'base64'),
    SCRIPT: read('transcript.txt').replaceAll('&', '&amp;').replaceAll('<', '&lt;'),
    MODEL: read('campaign.js'),
    UI: read('ui.js'),
  };
  const template = read('template.html');
  for (const key in slots) {
    if (template.split('@@' + key + '@@').length !== 2) throw Error('Expected one slot for ' + key);
  }
  return template.replace(/@@([A-Z]+)@@/g, (_, key) => {
    if (!slots[key]) throw Error('Missing content for ' + key);
    return slots[key];
  });
}
if (require.main === module) fs.writeFileSync(path.join(__dirname, 'index.html'), build());
module.exports = build;
