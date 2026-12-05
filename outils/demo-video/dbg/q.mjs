const A='http://localhost:8083';
const login=async e=>(await (await fetch(A+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:e,motDePasse:'admin12345'})})).json()).token;
const get=async(t,p)=>{const r=await fetch(A+p,{headers:{Authorization:'Bearer '+t}});return r.status+' '+(await r.text()).slice(0,1500)};
const adm=await login('admin@fleetpulse.tn');
console.log(await get(adm,'/api/admin/quartier/parametres'));
console.log(await get(adm,'/api/admin/quartier/statistiques'));
const c=await get(adm,'/api/admin/quartier/commerces'); console.log(c.slice(0,800));
for (const e of ['client0001@demo.fleetpulse.tn','client0002@demo.fleetpulse.tn','client0003@demo.fleetpulse.tn']){const t=await login(e);console.log(e, await get(t,'/api/adresses'), await get(t,'/api/auth/moi').catch(()=>''));}
