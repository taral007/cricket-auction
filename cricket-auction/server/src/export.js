// ============================================================================
//  EXPORTS  —  CSV (players, results) and a printable PDF of team sheets.
//  pdfkit is pure JavaScript, so no native build is needed on the server.
// ============================================================================

import PDFDocument from 'pdfkit';
import * as repo from './repo.js';

function csvCell(v) {
  if (v == null) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const money = (n) => (n == null ? '' : Number(n).toLocaleString('en-IN'));

// ---- CSV: every player with all their form details ----
export function playersCsv(t) {
  const teamName = (id) => { const tm = repo.getTeam(id); return tm ? tm.name : ''; };
  const head = ['Name', 'Age', 'Type', 'Category', 'T-shirt', 'Food', 'Transaction ID',
    'Status', 'Auction', 'Sold To', 'Sold Price'];
  const lines = [head.join(',')];
  for (const p of repo.listPlayers(t.id)) {
    lines.push([
      p.name, p.age, p.type, p.category || '', p.tshirt_size || '', p.food_pref || '',
      p.payment_poc || '', p.status, p.auction_status,
      p.sold_to_team_id ? teamName(p.sold_to_team_id) : '', p.sold_price || '',
    ].map(csvCell).join(','));
  }
  return lines.join('\n');
}

// ---- CSV: auction results (who bought whom, and the unsold) ----
export function resultsCsv(t) {
  const teams = repo.listTeams(t.id);
  const approved = repo.approvedPlayers(t.id);
  const lines = [['Team', 'Player', 'Type', 'Category', 'Price'].join(',')];
  for (const tm of teams) {
    const bought = approved.filter((p) => p.auction_status === 'sold' && p.sold_to_team_id === tm.id);
    for (const p of bought) lines.push([tm.name, p.name, p.type, p.category || '', p.sold_price].map(csvCell).join(','));
  }
  for (const p of approved.filter((p) => p.auction_status === 'unsold'))
    lines.push(['UNSOLD', p.name, p.type, p.category || '', ''].map(csvCell).join(','));
  return lines.join('\n');
}

// ---- PDF: a team sheet per team + an unsold list ----
export function resultsPdf(t, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  doc.pipe(res);

  const budget = repo.budgetPerTeam(t);
  const teams = repo.listTeams(t.id);
  const approved = repo.approvedPlayers(t.id);

  doc.fillColor('#0A1324').font('Helvetica-Bold').fontSize(22).text(t.name);
  doc.font('Helvetica').fontSize(10).fillColor('#64748b')
    .text('Auction results · generated ' + new Date().toLocaleString('en-IN'));
  doc.moveDown(1.2);

  teams.forEach((tm) => {
    const bought = approved.filter((p) => p.auction_status === 'sold' && p.sold_to_team_id === tm.id);
    const spent = bought.reduce((s, p) => s + (p.sold_price || 0), 0);

    if (doc.y > 720) doc.addPage();
    doc.fillColor('#0A1324').font('Helvetica-Bold').fontSize(14).text(tm.name);
    doc.font('Helvetica').fontSize(9.5).fillColor('#64748b')
      .text(bought.length + ' players · spent ' + money(spent) + ' · purse left ' + money(budget - spent));
    doc.moveDown(0.4);

    if (bought.length === 0) {
      doc.fillColor('#94a3b8').fontSize(10).text('   (no players bought)');
    } else {
      bought.forEach((p) => {
        doc.fillColor('#1e293b').fontSize(10.5).text(
          '   •  ' + p.name + '   —   ' + p.type + (p.category ? ' (' + p.category + ')' : '') +
          '   —   ' + money(p.sold_price), { lineGap: 2 });
      });
    }
    doc.moveDown(0.9);
  });

  const unsold = approved.filter((p) => p.auction_status === 'unsold');
  if (unsold.length) {
    if (doc.y > 700) doc.addPage();
    doc.fillColor('#0A1324').font('Helvetica-Bold').fontSize(13).text('Unsold (' + unsold.length + ')');
    doc.moveDown(0.3).font('Helvetica');
    unsold.forEach((p) => doc.fillColor('#64748b').fontSize(10.5)
      .text('   •  ' + p.name + '   —   ' + p.type + (p.category ? ' (' + p.category + ')' : '')));
  }

  doc.end();
}
