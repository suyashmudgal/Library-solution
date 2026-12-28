import {createHandler} from './handler.mjs'

// Use only fixed application SQL. Values always travel separately as parameters.
export function postgresApi(pool){
  return createHandler({
    async listVersion(owner){
      // Forms are immutable. Only the membership list and decision can change.
      const result=await pool.query(
        "SELECT md5(coalesce(string_agg(id || status, ',' ORDER BY rowid),'')) AS version FROM cardmaker.requests WHERE account=$1",
        [owner])
      return result.rows[0].version
    },
    prepare(statement){
      let index=0
      const query=statement.replace(/\b(accounts|sessions|requests)\b/g,'cardmaker.$1')
        .replace(/\?/g,()=>'$'+(++index))
      return {
        async get(...values){return (await pool.query(query,values)).rows[0]},
        async all(...values){return (await pool.query(query,values)).rows},
        async run(...values){
          const result=await pool.query(query,values)
          return {changes:result.rowCount??result.affectedRows}
        }
      }
    },
    close:()=>pool.end()
  })
}
