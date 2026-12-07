const A='http://localhost:8083';
const login=async e=>(await (await fetch(A+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:e,motDePasse:'admin12345'})})).json()).token;
const get=async(t,p)=>{const r=await fetch(A+p,{headers:{Authorization:'Bearer '+t}});return await r.json()};
const adm=await login('admin@fleetpulse.tn');
const c=await get(adm,'/api/admin/comptes'); const l=c.content||c; console.log(l.length, Object.keys(l[0]));
for (const x of l.filter(x=>/test\.|yasmine|sana|youssef|chezamira|karim|client000[1-6]/i.test(x.email))) console.log(JSON.stringify(x).slice(0,300));
