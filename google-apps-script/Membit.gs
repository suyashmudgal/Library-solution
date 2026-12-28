// Standalone Apps Script. Only paste this into your own private project.
function doPost(e) {
  const data = JSON.parse(e.postData.contents)
  const sheet = '__SHEET__'
  const owner = '__OWNER__'
  if (data.key !== '__KEY__' || data.owner !== owner || data.sheet !== sheet) {
    throw new Error('Invalid connection')
  }
  const lock = LockService.getScriptLock()
  lock.waitLock(15000)
  try {
    const file = SpreadsheetApp.openById(sheet)
    const title = 'Membit Admissions'
    const headers = ['Member ID','Name','Mobile','Guardian','Seat','Plan','Fee (INR)','Payment date','Joining date','Valid until']
    const tab = file.getSheetByName(title) || file.insertSheet(title)
    if (!tab.getLastRow()) {
      tab.appendRow(headers)
      tab.getRange(1,1,1,headers.length).setBackground('#5135ab').setFontColor('#ffffff').setFontWeight('bold')
      tab.setFrozenRows(1)
    }
    if (tab.getRange(1,1,1,headers.length).getValues()[0].join('|') !== headers.join('|')) {
      throw new Error('Check the Membit Admissions tab headers')
    }
    if (data.row) {
      const row = data.row
      if (row.length !== headers.length || !/^MEM[A-F0-9]{10}$/.test(row[0])) throw new Error('Invalid row')
      const exists = tab.getRange(1,1,tab.getLastRow(),1).createTextFinder(row[0]).matchEntireCell(true).findNext()
      if (!exists) {
        const values = row.map((value,i) => i===6 ? Number(value) : String(value || '').replace(/^(\s*[=+@-])/, "'$1"))
        tab.getRange(tab.getLastRow()+1,1,1,headers.length).setNumberFormats([headers.map((_,i)=>i===6?'0.00':'@')]).setValues([values])
      }
    }
    SpreadsheetApp.flush()
    return ContentService.createTextOutput(JSON.stringify({ok:true,sheet,owner})).setMimeType(ContentService.MimeType.JSON)
  } finally {
    lock.releaseLock()
  }
}
