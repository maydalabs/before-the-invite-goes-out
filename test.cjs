const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync(__dirname + '/index.html', 'utf8');
const source = html.split('<script id="campaign-model">')[1].split('</script>')[0];
const {model,audience} = new Function(source + '\nreturn {model, audience};')();
assert.ok(!html.includes('fetch(') && !html.includes('localStorage'));
assert.ok(!html.match(/<(?:form|iframe)|src\s*=|https:\/\/(?!events\.example)/));
assert.ok(html.includes('How do you split it?') && html.includes('Ürünleri nasıl paylaştırırsınız?'));
assert.ok(html.includes('bits[4]=false;update()'));
assert.deepEqual(audience(),{input:2400,dupes:180,stops:70,booked:50,eligible:2100});
for(let i=0;i<32;i++){
 const bits=Array.from({length:5},(_,j)=>!!(i&2**j)),x=model(bits);
 assert.equal(x.ready,(i&15)===15);
 assert.equal(x.signed,i===31);
 assert.equal(x.recipients,i%2?2100:2400);
 assert.equal(x.href.includes('utm_medium=email'),bits[2]);
 assert.equal(x.time.includes('16:00'),bits[1]);
}
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Istanbul',weekday:'long',hour:'2-digit',minute:'2-digit'});
assert.match(fmt.format(new Date('2027-02-10T13:00:00Z')),/Wednesday.*16:00/);
console.log('32 states, 2,400 mock rows, opt-out precedence and event time passed');
