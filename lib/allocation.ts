import mongoose from 'mongoose';
import { Assignment, Lead, Notification, Provider, Service } from '@/models';
import { monthKey } from '@/lib/http';

export async function distributeLead(leadId:string) {
  const session=await mongoose.startSession(); let outcome:any={status:'pending',reason:'Allocation not completed'};
  try {
    await session.withTransaction(async()=>{
      const lead=await Lead.findById(leadId).session(session); if(!lead) throw new Error('Lead not found');
      const existing=await Assignment.countDocuments({lead:lead._id}).session(session); if(existing===3){outcome={status:'allocated',assigned:3};return;}
      const service=await Service.findOne({name:lead.service}).session(session); if(!service) throw new Error('Unknown service');
      const month=monthKey();
      const mandatory=await Provider.find({_id:{$in:service.mandatoryProviders}}).session(session);
      if(mandatory.length!==service.mandatoryProviders.length) { outcome={status:'pending',reason:'A mandatory provider is missing'}; await Lead.updateOne({_id:lead._id},{$set:{allocationStatus:'pending',allocationReason:outcome.reason}},{session}); return; }
      for(const p of mandatory){
        if(!p.active){outcome={status:'pending',reason:`${p.name} is inactive`};await Lead.updateOne({_id:lead._id},{$set:{allocationStatus:'pending',allocationReason:outcome.reason}},{session});return;}
        const count=p.quotaMonth===month?p.leadsReceivedThisMonth:0;
        if(count>=p.monthlyQuota){outcome={status:'pending',reason:`${p.name} has exhausted the monthly quota`};await Lead.updateOne({_id:lead._id},{$set:{allocationStatus:'pending',allocationReason:outcome.reason}},{session});return;}
      }
      const pool=await Provider.find({_id:{$in:service.rotationPool}}).session(session);
      const eligible=pool.filter((p:any)=>p.active && (p.quotaMonth!==month || p.leadsReceivedThisMonth<p.monthlyQuota));
      const needed=3-mandatory.length;
      if(eligible.length<needed){outcome={status:'pending',reason:`Only ${eligible.length} eligible rotation providers remain; ${needed} required`};await Lead.updateOne({_id:lead._id},{$set:{allocationStatus:'pending',allocationReason:outcome.reason}},{session});return;}
      const cursor=service.rotationCursor%service.rotationPool.length;
      const ordered=Array.from({length:service.rotationPool.length},(_,i)=>service.rotationPool[(cursor+i)%service.rotationPool.length]);
      const chosen=ordered.map((id:string)=>eligible.find((p:any)=>String(p._id)===String(id))).filter(Boolean).slice(0,needed) as any[];
      if(chosen.length!==needed){outcome={status:'pending',reason:'Could not find enough eligible providers'};await Lead.updateOne({_id:lead._id},{$set:{allocationStatus:'pending',allocationReason:outcome.reason}},{session});return;}
      const all=[...mandatory,...chosen];
      for(const p of all){
        const updated=await Provider.updateOne({_id:p._id,active:true,$or:[{quotaMonth:{$ne:month}},{leadsReceivedThisMonth:{$lt:p.monthlyQuota}}]},[{$set:{quotaMonth:month,leadsReceivedThisMonth:{$add:[{$cond:[{$eq:['$quotaMonth',month]},'$leadsReceivedThisMonth',0]},1]}}}],{session});
        if(updated.modifiedCount!==1) throw new Error(`${p.name} quota changed during allocation; retry the lead`);
      }
      for(const p of all){const [assignment]=await Assignment.create([{lead:lead._id,provider:p._id}],{session});const failed=process.env.SIMULATE_NOTIFICATION_FAILURE==='true';await Notification.create([{assignment:assignment._id,status:failed?'failed':'sent',attempts:1,lastError:failed?'Simulated notification delivery failure':''}],{session});}
      await Service.updateOne({_id:service._id},{$set:{rotationCursor:(cursor+1)%service.rotationPool.length}},{session});
      await Lead.updateOne({_id:lead._id},{$set:{allocationStatus:'allocated',allocationReason:''}},{session});
      outcome={status:'allocated',assigned:3,providers:all.map((p:any)=>p.name)};
    });
  } finally { await session.endSession(); }
  return outcome;
}
