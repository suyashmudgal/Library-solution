import {createHandler} from './handler.mjs'

// Use only fixed application SQL. Values always travel separately as parameters.
export function postgresApi(pool){
  return createHandler({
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
