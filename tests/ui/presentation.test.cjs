'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The DOM is the external boundary. Exercise the actual row renderer without
// starting the application, a server, or a candidate workspace.
class Node {
  constructor() {
    this.children = [];
    this.dataset = {};
    this.value = '';
    this.classList = {toggle() {}, add() {}};
  }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return (this.text || '') + this.children.map(n => n.textContent || '').join(''); }
  append(...nodes) { this.children.push(...nodes.map(n => typeof n === 'string' ? {textContent:n} : n)); }
  add(node) { this.append(node); }
  setAttribute() {}
  addEventListener() {}
}
function renderer() {
  const controls = new Map();
  const context = vm.createContext({
    document: {
      querySelector(selector) {
        if (!controls.has(selector)) controls.set(selector, new Node());
        return controls.get(selector);
      },
      querySelectorAll: () => [],
      createElement: () => new Node(),
      addEventListener() {},
    },
    window: {addEventListener() {}, setInterval() {}},
    JobHuntFiles: {Session: class {}},
    Option: class extends Node {
      constructor(text, value) { super(); this.textContent = text; this.value = value; }
    },
  });
  const app = fs.readFileSync(path.join(__dirname, '../../skills/job-hunt/assets/tracker/app.js'), 'utf8');
  vm.runInContext(app.replace('\nvoid initialize();', '\n'), context);
  return role => {
    context.fixtureRole = {id:'example', rank:1, company:'Example', title:'Coordinator', ...role};
    const row = vm.runInContext('renderRow(fixtureRole)', context);
    return {pay:row.children[3].textContent, deadline:row.children[4].textContent,
      annualBounds:vm.runInContext('annualBounds(fixtureRole)', context)};
  };
}

test('saved posted pay is visible when normalized period/currency are missing', () => {
  const label = '$167,475–$234,150 NYC base';
  assert.equal(renderer()({postedPay:label, payMin:167475, payMax:234150, payBasis:'base salary'}).pay, label);
});
test('hourly, OTE and uncertain pay wording remains visible without conversion', () => {
  const render = renderer();
  for (const label of ['USD 25–30/hour base', 'CAD 150k–190k OTE', '$200–$240; pay units unverified']) {
    assert.equal(render({postedPay:label}).pay, label);
  }
});
test('structured annual base pay remains available without source wording', () => {
  const result = renderer()({payMin:150000, payMax:180000, payCurrency:'USD', payPeriod:'annual', payBasis:'base'});
  assert.equal(result.pay, 'USD 150k–USD 180k');
});
test('saved deadline wording including time is visible in the row', () => {
  const label = 'Dec 14 at 1 a.m. Eastern';
  assert.equal(renderer()({deadline:'2026-12-14T01:00:00-05:00', deadlineText:label}).deadline, label);
  assert.equal(renderer()({deadlineText:'Applications close when filled'}).deadline, 'Applications close when filled');
});
test('a recorded deadline date displays its year when source wording is absent', () => {
  assert.equal(renderer()({deadline:'2027-01-15'}).deadline, 'Jan 15, 2027');
});
test('missing details are explicit unknowns', () => {
  const result = renderer()({});
  assert.equal(result.pay, 'Unknown');
  assert.equal(result.deadline, 'Unknown');
});
test('displaying source pay does not infer annual filtering eligibility', () => {
  const result = renderer()({postedPay:'USD 25–30/hour', payMin:25, payMax:30, payBasis:'base'});
  assert.equal(result.annualBounds, null);
});
