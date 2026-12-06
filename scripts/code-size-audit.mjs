// Audit the actual source graph, not the number of files or generated bundles.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = process.cwd();
const rel = p => path.relative(root,p).replaceAll(path.sep,'/');
const walk = dir => fs.existsSync(dir) ? fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]) : [];
const isCode = p => /\.(?:[cm]?[jt]sx?|css)$/.test(p);
const files = [...walk(path.join(root,'src')), ...walk(path.join(root,'scripts')), ...walk(path.join(root,'tools')),path.join(root,'server.ts'),path.join(root,'vite.config.ts'),path.join(root,'index.html')].filter(p=>fs.existsSync(p)&&(isCode(p)||p.endsWith('.html')));
const sources = files.filter(p=>rel(p).startsWith('src/')&&isCode(p)||rel(p)==='server.ts');
const content = new Map(files.map(p=>[p,fs.readFileSync(p,'utf8')]));
const known = new Set(files);
const config = ts.readConfigFile(path.join(root,'tsconfig.json'),ts.sys.readFile);
const options = ts.parseJsonConfigFileContent(config.config,ts.sys,root).options;
const edges=new Map(), unresolved=[], dynamic=[];
for(const [file,body] of content) {
 const deps=new Set();
 const add=specifier=>{
  const clean=specifier.split(/[?#]/)[0];
  const result=ts.resolveModuleName(clean,file,options,ts.sys).resolvedModule?.resolvedFileName;
  if(result&&known.has(path.resolve(result))) {deps.add(path.resolve(result));return;}
  if(!clean.startsWith('.')&&!clean.startsWith('/')&&!clean.startsWith('@/'))return;
  const base=clean.startsWith('@/')?path.resolve(root,clean.slice(2)):clean.startsWith('/')?path.resolve(root,clean.slice(1)):path.resolve(path.dirname(file),clean);
  const target=[base,...['.ts','.tsx','.js','.jsx','.css','.mjs','/index.ts','/index.tsx'].map(ext=>base+ext)].find(p=>known.has(p));
  if(target)deps.add(target);
  else if(/\.(?:ts|tsx|js|jsx|css|mjs)$/.test(clean))unresolved.push([rel(file),specifier]);
 };
 if(/\.[cm]?[jt]sx?$/.test(file)){
  const ast=ts.createSourceFile(file,body,ts.ScriptTarget.Latest,true);
  const visit=node=>{
   if((ts.isImportDeclaration(node)||ts.isExportDeclaration(node))&&node.moduleSpecifier&&ts.isStringLiteralLike(node.moduleSpecifier))add(node.moduleSpecifier.text);
   if(ts.isImportTypeNode(node)&&ts.isLiteralTypeNode(node.argument)&&ts.isStringLiteralLike(node.argument.literal))add(node.argument.literal.text);
   if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||node.expression.getText(ast)==='require')){
    const arg=node.arguments[0];if(arg&&ts.isStringLiteralLike(arg))add(arg.text);else dynamic.push([rel(file),node.getText(ast).slice(0,160)]);
   }
   if(ts.isCallExpression(node)&&node.expression.getText(ast).startsWith('import.meta.glob'))dynamic.push([rel(file),node.getText(ast).slice(0,160)]);
   if(ts.isNewExpression(node)&&node.expression.getText(ast)==='URL'&&node.arguments?.[0]&&ts.isStringLiteralLike(node.arguments[0]))add(node.arguments[0].text);
   ts.forEachChild(node,visit);
  };visit(ast);
  for(const item of ts.preProcessFile(body,true,true).importedFiles)add(item.fileName);
 }else{
  for(const m of body.matchAll(/(?:src\s*=\s*|@import\s+(?:url\(\s*)?|url\(\s*)["']([^"']+)["']/g))add(m[1]);
 }
 edges.set(file,deps);
}
const roots=files.filter(p=>!rel(p).startsWith('src/')||rel(p)==='src/main.tsx'||p.endsWith('.d.ts'));
const reachable=new Set(), queue=[...roots];
while(queue.length){const p=queue.pop();if(reachable.has(p))continue;reachable.add(p);for(const d of edges.get(p)??[])queue.push(d);}
const sizes=p=>fs.statSync(p).size;
const rows=sources.map(p=>({file:rel(p),bytes:sizes(p),reachable:reachable.has(p),incoming:[...edges].filter(([,ds])=>ds.has(p)).map(([f])=>rel(f))})).sort((a,b)=>b.bytes-a.bytes);
const candidates=rows.filter(r=>!r.reachable);
const report={sourceFiles:rows.length,sourceBytes:rows.reduce((n,r)=>n+r.bytes,0),reachableBytes:rows.filter(r=>r.reachable).reduce((n,r)=>n+r.bytes,0),candidateBytes:candidates.reduce((n,r)=>n+r.bytes,0),candidates,dynamic,unresolved,largest:rows.slice(0,30)};
console.log('RAQIM_CODE_AUDIT_BEGIN');
console.log(JSON.stringify(report,null,2));
console.log('RAQIM_CODE_AUDIT_END');
fs.writeFileSync('code-audit.json',JSON.stringify(report,null,2));
