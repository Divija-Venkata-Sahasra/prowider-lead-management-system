import { Provider, Service } from '@/models';
const definitions = [
  {name:'Provider 1',services:['Service 1','Service 3']},{name:'Provider 2',services:['Service 1','Service 3']},{name:'Provider 3',services:['Service 1','Service 3']},{name:'Provider 4',services:['Service 1','Service 3']},
  {name:'Provider 5',services:['Service 2','Service 3']},{name:'Provider 6',services:['Service 2','Service 3']},{name:'Provider 7',services:['Service 2','Service 3']},{name:'Provider 8',services:['Service 2','Service 3']}
];
export async function seedDatabase() {
  for (const p of definitions) await Provider.updateOne({name:p.name},{$setOnInsert:{...p,monthlyQuota:10,active:true,leadsReceivedThisMonth:0,quotaMonth:''}},{upsert:true});
  const ids = await Provider.find().lean(); const id=(n:number)=>String(ids.find((p:any)=>p.name===`Provider ${n}`)?._id);
  const services=[{name:'Service 1',mandatoryProviders:[id(1)],rotationPool:[id(2),id(3),id(4)]},{name:'Service 2',mandatoryProviders:[id(5)],rotationPool:[id(6),id(7),id(8)]},{name:'Service 3',mandatoryProviders:[id(1),id(4)],rotationPool:[id(2),id(3),id(5),id(6),id(7),id(8)]}];
  for(const s of services) await Service.updateOne({name:s.name},{$setOnInsert:s},{upsert:true});
}
