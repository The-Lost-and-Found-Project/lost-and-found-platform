/** @typedef {{label:string,detail:string,step:string,source?:string,href?:string}} Theme */
/** @typedef {{id:string,theme:string,prompt:string}} Question */
/** @typedef {{title:string,description:string,prompt:string,themes:Record<string,Theme>,questions:Question[]}} Reflection */
/** @param {Array<[string,string[]]>} grouped */
function weave(grouped) {
 return Array.from({length:3},(_,index)=>grouped.map(([theme,prompts])=>({
  id:theme+"-"+(index+1),theme,prompt:prompts[index],
 }))).flat();
}
/** @type {Record<"gifts"|"relationships",Reflection>} */
export const reflections={
 gifts:{
  title:"Spiritual Gifts Reflection",
  description:"Explore patterns in how you serve, then try one small step with your church or group.",
  prompt:"Think about things you actually did in the last six months, not what you wish you did.",
  themes:{
   mercy:{label:"Mercy and care",detail:"You notice people who may be carrying pain or being overlooked.",step:"Check in with someone who has been absent. Ask what help would actually be welcome, then follow through.",source:"Romans 12:8",href:"https://biblehub.com/romans/12-8.htm"},
   service:{label:"Practical service",detail:"You notice work that needs to be done and help without making it about recognition.",step:"Try one behind-the-scenes role at your next gathering and ask afterward what helped.",source:"1 Peter 4:10–11",href:"https://biblehub.com/bsb/1_peter/4.htm"},
   teaching:{label:"Teaching",detail:"You enjoy helping others understand Scripture and see why it matters.",step:"Prepare one short passage in context, then explain it to a trusted small-group leader and ask for honest feedback.",source:"Romans 12:7",href:"https://biblehub.com/romans/12-7.htm"},
   encouragement:{label:"Encouragement",detail:"You help people see a faithful next step when they feel stuck or discouraged.",step:"Tell someone one specific good thing you have noticed them doing. Ask whether they would like prayer or help with a next step.",source:"Romans 12:8",href:"https://biblehub.com/romans/12-8.htm"},
   generosity:{label:"Generosity",detail:"You look for ways to share what you already have without putting someone in your debt.",step:"Pick one need you can meet within your means and give quietly, without asking the recipient to tell their story.",source:"Romans 12:8",href:"https://biblehub.com/romans/12-8.htm"},
   leadership:{label:"Leadership and coordination",detail:"You help people act together by clarifying what matters and making room for their contributions.",step:"Ask to coordinate one small, time-limited task. Give each person a clear part, then listen to what would have helped them.",source:"Romans 12:8",href:"https://biblehub.com/romans/12-8.htm"},
   wisdom:{label:"Wisdom and discernment",detail:"You help others slow down, check what is true, and think through a response shaped by Scripture.",step:"With permission, help a trusted team weigh a decision. Name what is known, what is unclear, and which Scripture shapes the next step.",source:"1 Corinthians 12:8–10",href:"https://biblehub.com/bsb/1_corinthians/12.htm"},
  },
  questions:weave([
   ["mercy",["I checked in with someone other people seemed to miss.","I stayed present with a hurting person without rushing to fix the situation.","I adjusted my plans to offer care someone told me they actually needed."]],
   ["service",["I noticed a practical task and did it before anyone had to ask.","I took care of a small, recurring job so others could do their part well.","I kept serving in a role even when almost nobody knew I was doing it."]],
   ["teaching",["I helped someone see how the verses around a passage affect its meaning.","I tried another example when my first explanation did not make sense to someone.","I prepared what I shared and invited someone to check my understanding of Scripture."]],
   ["encouragement",["I named one specific strength I saw in a person who felt discouraged.","I helped someone turn a broad hope into one manageable next step.","I followed up to steady someone after a hard conversation or setback."]],
   ["generosity",["I planned in advance to share resources rather than waiting for leftovers.","I offered something useful without expecting attention or a favor in return.","I changed how I used something I owned so it could help meet another person’s need."]],
   ["leadership",["I helped a group clarify its goal when people were pulling in different directions.","I matched tasks to people’s strengths instead of doing all the work myself.","I made space for a quieter person’s input before a group made a decision."]],
   ["wisdom",["I helped people separate what they knew from what they were assuming.","I encouraged a group to slow down when a quick answer seemed too easy.","I helped someone weigh advice against Scripture, context, and the likely impact on others."]],
  ]),
 },
 relationships:{
  title:"How You Feel Cared For",
  description:"An original L&F relationship quiz about the kinds of support that matter most to you right now.",
  prompt:"Think about one close, safe relationship. Answer for this season of life, not for how someone else expects you to answer.",
  themes:{
   understanding:{label:"Feeling understood",detail:"You may feel most cared for when someone notices what is going on with you and listens well.",step:"Try: ‘When I tell you about a hard day, could you ask me one question before offering advice?’"},
   reliable:{label:"Feeling backed up",detail:"You may feel cared for when people do what they said they would do and share a burden you usually carry.",step:"Try: ‘One concrete thing that would help this week is ____. Can we agree on when it will happen?’"},
   repair:{label:"Reconnecting after tension",detail:"You may feel most secure when someone names a hurt, owns their part, and makes a clear effort to reconnect.",step:"Try: ‘When we’re both ready, I’d like us to name what happened and decide what we’ll do differently next time.’"},
   agency:{label:"Having your pace respected",detail:"You may feel cared for when someone asks before stepping in and lets you set the pace of a conversation or decision.",step:"Try: ‘Before helping, could you ask whether I want company, a hand with it, or time to think?’"},
  },
  questions:weave([
   ["understanding",["It means a lot when someone remembers a small detail I shared and asks me about it later.","After a hard day, being listened to first helps more than hearing a solution right away.","I feel seen when someone checks that they understood me instead of assuming they did."]],
   ["reliable",["I feel supported when someone notices a recurring burden and offers to take a specific part.","A promise kept on a busy day makes me feel more secure than a grand promise for later.","When plans change, telling me early and helping make a new plan feels like care."]],
   ["repair",["After a disagreement, naming the hurt matters to me more than moving quickly to the next topic.","A clear apology followed by a change in behavior helps me reconnect.","It helps when someone checks in at the time we agreed to talk again after cooling down."]],
   ["agency",["I appreciate being asked what support I want before someone starts helping.","I feel respected when I can say ‘not now’ without being pressed to explain.","I can be more open when I know we can pause a hard conversation and agree on when to return to it."]],
  ]),
 },
};
/** @param {Reflection} reflection @param {Record<string,number>} answers */
export function scoreReflection(reflection,answers) {
 const sums=new Map(Object.keys(reflection.themes).map(key=>[key,{sum:0,count:0}]));
 let answered=0;
 for(const q of reflection.questions){
  if(!Object.hasOwn(answers,q.id))continue;
  const value=answers[q.id];
  if(!Number.isInteger(value)||value<1||value>4)continue;
  const theme=sums.get(q.theme);
  if(theme){theme.sum+=value;theme.count++;answered++;}
 }
 if(answered!==reflection.questions.length)return null;
 const scores=Array.from(sums.entries(),([key,{sum,count}])=>({key,score:count?sum/count:0,...reflection.themes[key]})).sort((a,b)=>b.score-a.score);
 const highest=scores[0]?.score??0;
 return {scores,leaders:scores.filter(row=>row.score===highest),even:scores.every(row=>row.score===highest),insufficientSignal:highest<=2};
}
