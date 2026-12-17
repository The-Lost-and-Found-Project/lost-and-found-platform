/** @typedef {{label:string,detail:string,step:string,source?:string,href?:string}} Theme */
/** @typedef {{id:string,theme:string,prompt:string}} Question */
/** @typedef {{title:string,description:string,prompt:string,themes:Record<string,Theme>,questions:Question[]}} Reflection */
/** @param {Array<[string,string[]]>} grouped */
function weave(grouped) {
 return Array.from({length:Math.max(...grouped.map(([,prompts])=>prompts.length))},(_,index)=>grouped.flatMap(([theme,prompts])=>prompts[index]?[{
  id:theme+"-"+(index+1),theme,prompt:prompts[index],
 }]:[])).flat();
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
   hospitality:{label:"Hospitality",detail:"You notice who is on the edge of a room and help them find a place without putting them on the spot.",step:"Welcome people at one gathering. Ask a new person whether they would like an introduction or a quiet place to settle in.",source:"1 Peter 4:9–10",href:"https://biblehub.com/bsb/1_peter/4.htm"},
   witness:{label:"Sharing the good news",detail:"You help people make sense of the good news about Jesus and leave room for honest questions.",step:"With someone who is interested, read a short Gospel story together and ask what they noticed before sharing your own thoughts.",source:"Ephesians 4:11–12",href:"https://biblehub.com/bsb/ephesians/4.htm"},
   faith:{label:"Faith and prayer",detail:"You turn to God when the next step is uncertain and help others pray without overpromising.",step:"Ask a trusted leader to pray with you about one ongoing need. Agree to follow up in a week and notice what you’re learning.",source:"1 Corinthians 12:9; Romans 12:12",href:"https://biblehub.com/bsb/1_corinthians/12.htm"},
  },
  questions:weave([
   ["mercy",[
    "After someone went quiet in our group, I checked in without making them explain their absence.",
    "When someone told me hard news, I stayed with them without rushing to give advice.",
    "I followed up with someone after the first wave of support had passed.",
    "I asked a person who was grieving what company or practical help would feel welcome.",
    "I offered support to someone whose return to the group felt awkward.",
    "I noticed when a plan could embarrass someone who needed help and suggested a more discreet approach."
   ]],
   ["service",[
    "Before a gathering, I noticed a practical job that would make the room work better and took care of it.",
    "I took a recurring behind-the-scenes job so someone else could focus on their role.",
    "When supplies were missing at the last minute, I found a workable substitute.",
    "After a group event ended, I helped close out the details other people were ready to leave behind.",
    "I finished a practical assignment even though nobody was likely to know who did it.",
    "I made a confusing task easier by setting out the tools or supplies in the order they would be needed."
   ]],
   ["teaching",[
    "I helped someone see how the verses around a passage change the way it reads.",
    "I tried another example when my first explanation did not make sense to someone.",
    "I prepared what I shared and asked someone to check my understanding of Scripture.",
    "I invited learners to explain what they understood rather than assuming I had been clear.",
    "I showed how a biblical principle applies to a real choice without making the choice for someone.",
    "I made an unfamiliar idea easier for a beginner without stripping away an important distinction."
   ]],
   ["encouragement",[
    "I named one specific strength I saw in a person who felt discouraged.",
    "I helped someone turn a broad hope into one manageable next step.",
    "I followed up to steady someone after a hard conversation or setback.",
    "When a person tried a new role, I pointed out where they were already making progress.",
    "I spoke an honest word of hope without pretending an obstacle was easy.",
    "After someone finished a difficult task, I thanked them for a part of the work most people had missed."
   ]],
   ["generosity",[
    "I planned in advance to share resources rather than waiting for leftovers.",
    "I offered something useful without expecting attention or a favor in return.",
    "I changed how I used something I owned so it could help meet another person’s need.",
    "Before giving, I asked what would be useful rather than deciding for the recipient.",
    "I shared equipment, space, or a useful skill when a person or group had no easy way to afford it.",
    "I kept a promise to give over time even after the need had stopped being visible."
   ]],
   ["leadership",[
    "I helped a group clarify its goal when people were pulling in different directions.",
    "I matched tasks to people’s strengths instead of doing all the work myself.",
    "I made space for a quieter person’s input before a group made a decision.",
    "When a plan went wrong, I helped the team adjust without blaming the person who raised the problem.",
    "I clarified who owned the next step so a group decision actually moved forward.",
    "I gave someone room to lead a small part and stayed available without taking over."
   ]],
   ["wisdom",[
    "I helped people separate what they knew from what they were assuming.",
    "I encouraged a group to slow down when a quick answer seemed too easy.",
    "I helped someone weigh advice against Scripture, context, and the likely impact on others.",
    "In a difficult decision, I noticed a downside that enthusiasm alone had made easy to miss.",
    "I was willing to say we did not have enough information to reach a fair conclusion.",
    "I helped two people name where they agreed before trying to decide what to do about their disagreement."
   ]],
   ["hospitality",[
    "At a gathering I made sure someone arriving alone had a person to sit with.",
    "I adjusted an invitation to make it easier for a person with different practical needs to come.",
    "I learned and used the name of a newcomer rather than assuming someone else would welcome them.",
    "I introduced people who might enjoy talking but did not yet know one another.",
    "I explained an unfamiliar group routine without making a guest feel foolish for asking.",
    "I offered a small way for someone new to participate without pressuring them to speak."
   ]],
   ["witness",[
    "When someone asked what I believe, I explained the good news in everyday words.",
    "I listened to what a person actually believed before sharing my own faith with them.",
    "I spoke about what Jesus had changed in my life without exaggerating the story.",
    "I made room for a sincere question about faith without treating it as a debate I needed to win.",
    "I offered to read a short Gospel passage with someone who wanted to know more about Jesus.",
    "After a conversation about faith, I let the other person choose whether they wanted to talk again."
   ]],
   ["faith",[
    "I brought a continuing need to God in prayer after the initial urgency had faded.",
    "When others felt overwhelmed, I helped them pray and choose a faithful action they could actually take.",
    "I prayed with someone who asked for it without promising an outcome God had not promised.",
    "I kept trusting God through a delayed answer while staying open to wise counsel.",
    "In a group decision, I made room for prayer before we settled on the most convenient plan.",
    "I followed up to give thanks for an answer to prayer or to keep praying when the need remained."
   ]],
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
   attention:{label:"Unhurried connection",detail:"You may feel especially close when someone protects time to be fully with you, even during an ordinary routine.",step:"Try: ‘Could we set aside a little time this week with no phones and no extra agenda?’"},
   warmth:{label:"Warmth and appreciation",detail:"Small moments of affection, delight, or a specific thank-you may help you feel loved and wanted.",step:"Try: ‘I feel close to you when ____. What kind of warmth feels welcome to you right now?’"},
  },
  questions:weave([
   ["understanding",[
    "It means a lot when someone remembers a small detail I shared and asks me about it later.",
    "After a hard day, being listened to first helps more than hearing a solution right away.",
    "I feel seen when someone checks that they understood me instead of assuming they did.",
    "When something good happens, I feel cared for when someone asks why it mattered to me.",
    "When I’m struggling to explain what is wrong, patience helps me feel understood.",
    "It matters when someone notices that I can be relieved and sad about the same change.",
    "I appreciate a question about how a decision affects me, even when the decision cannot change.",
    "I feel connected when someone remembers what I said was hard about a recurring situation.",
    "I feel heard when someone can reflect my concern back without needing to agree with my conclusion.",
    "When I’ve been unusually quiet, a gentle check-in feels more caring than a guess about my mood."
   ]],
   ["reliable",[
    "I feel supported when someone notices a recurring burden and offers to take a specific part.",
    "A promise kept on a busy day makes me feel more secure than a grand promise for later.",
    "When plans change, telling me early and helping make a new plan feels like care.",
    "During a family emergency, concrete help with a small task feels especially meaningful.",
    "I value someone remembering to follow through without needing several reminders.",
    "When we agree to share work, I feel cared for when we divide it before one person has done most of it.",
    "I trust a small offer of help with a clear time more than a broad offer I have to arrange myself.",
    "If someone cannot keep a commitment, telling me promptly matters more than a perfect explanation.",
    "When I’m starting something hard, having someone keep an agreed check-in time makes it feel less lonely.",
    "I feel supported when someone remembers the part of a plan I cannot easily do alone."
   ]],
   ["repair",[
    "After a disagreement, naming the hurt matters to me more than moving quickly to the next topic.",
    "A clear apology followed by a change in behavior helps me reconnect.",
    "It helps when someone checks in at the time we agreed to talk again after cooling down.",
    "After a misunderstanding in front of others, I value a private conversation more than a public explanation.",
    "When we both contributed to a conflict, I value hearing what the other person can own without listing my faults first.",
    "I can reconnect more easily when we agree on one specific step to keep the same issue from repeating.",
    "It matters when someone apologizes for their impact even if they did not mean to hurt me.",
    "After tension, I appreciate being asked whether I’m ready for normal conversation rather than expected to be over it.",
    "When plans fall apart, naming what each of us needed helps more than pretending nobody was disappointed.",
    "When trust needs rebuilding, small changes repeated over time matter more to me than one emotional conversation."
   ]],
   ["agency",[
    "I appreciate being asked what support I want before someone starts helping.",
    "I feel respected when I can say ‘not now’ without being pressed to explain.",
    "I can be more open when I know we can pause a hard conversation and agree on when to return to it.",
    "I feel cared for when someone asks before telling other people about a personal struggle I shared.",
    "When I’m making a big decision, it helps when someone offers input without requiring me to take their advice.",
    "It matters that my preference counts even when it is not the easiest option for the other person.",
    "I appreciate being invited into a decision that will affect my time before it is announced as settled.",
    "I feel safe declining a gathering when the invitation does not come with guilt or a penalty.",
    "When I need space, an agreed time to reconnect helps more than repeated messages asking if I am ready.",
    "I can enjoy help more when I can choose which parts of a task I want to keep doing myself."
   ]],
   ["attention",[
    "An unrushed conversation with both phones put away helps me feel close.",
    "I feel connected when we choose one ordinary thing to enjoy together, even when there is nothing special planned.",
    "On a demanding week, setting aside a few predictable minutes together means a lot to me.",
    "I value someone protecting the time we planned instead of fitting me around whatever comes up.",
    "When we are far apart, a time set aside to talk feels more connecting than a string of rushed messages.",
    "I appreciate small routines we return to together, like a weekly walk or a quiet breakfast.",
    "It matters when someone sometimes joins me in an activity I enjoy, without needing to make it their favorite too.",
    "When I have a big day coming up, I enjoy having a low-pressure way to spend time together beforehand.",
    "I feel close when we can be together without needing to fill every moment with talking or plans.",
    "After a busy stretch, a simple invitation to make time together helps me feel remembered."
   ]],
   ["warmth",[
    "A specific word of appreciation in an ordinary moment stays with me.",
    "A kind greeting after we have been apart helps me feel welcomed.",
    "It means a lot when someone celebrates a small accomplishment with me instead of waiting for a milestone.",
    "I feel close when affection is offered in a way we both welcome and either of us can decline.",
    "A familiar joke shared kindly can make me feel like someone knows and enjoys me.",
    "I appreciate a small, personal gesture that shows someone thought of me when we were apart.",
    "During stress, a warm tone means more to me than a polished speech.",
    "I feel valued when someone says what they enjoy about who I am, not just what I do for them.",
    "A moment of affection feels especially meaningful when there is no expectation that I return it immediately.",
    "It matters when the people close to me say they are glad to see me, even on an uneventful day."
   ]],
  ]),
 },
};
/** @param {Reflection} reflection @param {Record<string,number>} answers */
export function scoreReflection(reflection,answers) {
 const sums=new Map(Object.keys(reflection.themes).map(key=>[key,{sum:0,count:0,total:0}]));
 let completed=0, skipped=0;
 for(const q of reflection.questions){
  const theme=sums.get(q.theme);
  if(!theme)continue;
  theme.total++;
  if(!Object.hasOwn(answers,q.id))continue;
  const value=answers[q.id];
  if(!Number.isInteger(value)||value<0||value>4)continue;
  completed++;
  if(value===0){skipped++;continue;}
  theme.sum+=value;
  theme.count++;
 }
 if(completed!==reflection.questions.length)return null;
 const scores=Array.from(sums.entries(),([key,{sum,count,total}])=>({key,score:count?sum/count:0,answered:count,total,...reflection.themes[key]}));
 const comparable=scores.filter(row=>row.answered>=Math.ceil(row.total*2/3)).sort((a,b)=>b.score-a.score);
 const highest=comparable[0]?.score??0;
 const enoughCoverage=comparable.length>=Math.ceil(scores.length/2);
 return {
  scores:comparable,
  unscored:scores.filter(row=>row.answered<Math.ceil(row.total*2/3)),
  skipped,enoughCoverage,
  leaders:enoughCoverage?comparable.filter(row=>highest-row.score<.25):[],
  even:comparable.length>0&&comparable.every(row=>highest-row.score<.25),
  insufficientSignal:highest<=2,
 };
}
