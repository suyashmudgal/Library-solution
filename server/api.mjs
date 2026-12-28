import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHandler} from './handler.mjs'

export function createApi(file){
  if(!file){
    const directory=process.env.CM_DATA_DIR || '.cardmaker-private'
    mkdirSync(directory,{recursive:true})
    file=join(directory,'owners.sqlite')
  }
  const db=new DatabaseSync(file)
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, role TEXT NOT NULL,
      salt TEXT NOT NULL, password BLOB NOT NULL, design TEXT, enabled INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, account TEXT REFERENCES accounts(id), expires INTEGER
    );
    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY, account TEXT REFERENCES accounts(id), ticket TEXT UNIQUE NOT NULL,
      form TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING', issued TEXT
    );
    CREATE INDEX IF NOT EXISTS by_owner ON requests(account);
  `)
  const columns=db.prepare('PRAGMA table_info(accounts)').all().map(c=>c.name)
  if(!columns.includes('category'))db.exec("ALTER TABLE accounts ADD COLUMN category TEXT NOT NULL DEFAULT 'Unclassified'")
  if(!columns.includes('sold'))db.exec("ALTER TABLE accounts ADD COLUMN sold INTEGER NOT NULL DEFAULT 0")
  for(const col of ['sheet_id','sheet_hook','sheet_key']){
    if(!columns.includes(col))db.exec('ALTER TABLE accounts ADD COLUMN '+col+' TEXT')
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS one_sheet_owner ON accounts(sheet_id)')
  if(!db.prepare('PRAGMA table_info(requests)').all().some(c=>c.name==='sheet_pending')){
    db.exec('ALTER TABLE requests ADD COLUMN sheet_pending TEXT')
  }
  return createHandler(db)
}
