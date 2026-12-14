import {readFile} from 'node:fs/promises';
export async function emergencyCatalog(){
 const copy=JSON.parse(await readFile(new URL('./catalog-snapshot.json',import.meta.url),'utf8'));
 if(!copy.rows?.length || !copy.rows.every(row=>[0,1,2,4,5].includes(row.status)))throw Error('invalid snapshot');
 return copy;
}
