/**
 * The words on the next-action card, in the three interface languages. One set
 * for Home, My Day and Goals, so the same step always reads the same way.
 *
 * {title}, {project}, {goal} and {work} are the learner's, author's or coach's
 * own words and are never translated here. Thai and Chinese need a check by a
 * fluent reader before a pilot (docs/explorer/BACKLOG.md).
 */
export const NEXT_TEXT = {
  en: {
    ui: { heading: 'Your next step', why: 'Why this matters', time: 'Planned time', first: 'Start with one small step', pause: 'You can stop and come back.', also: 'Your coach is also looking at {work}.', yourWork: 'your work', minutes: '{n} minutes', hours: '{n} hours', hour: '1 hour' },
    loadingGoals: { title: 'Finding your next step…', body: 'Loading your saved learning plan.' },
    loadingCourses: { title: 'Finding your next project step…', body: 'Your personal checklist has no remaining items. Loading your project records.' },
    revision: { title: 'Improve {work}', body: 'Your coach read your work and suggested a change.', action: 'See the feedback', source: 'From your coach', why: 'Changing work after feedback is how good projects get better.', first: 'Read the feedback and choose one thing to change.' },
    goalStep: { title: '{title}', body: 'A step towards your goal: {goal}', action: 'Open my goal', source: 'Your goal', why: 'You chose this goal, and this step moves it forward.', first: 'Get out what you need for this step.' },
    todayItem: { title: '{title}', body: 'A small thing you chose to do today.', action: 'Open my plan', source: 'Your plan', why: 'You chose this for today.', first: 'Get out what you need, then begin.' },
    recheck: { title: 'Re-check your completed sessions', body: '{project}’s session numbers were corrected. Confirm which sessions you’ve finished.', action: 'Open project', source: 'Your current project', why: 'It keeps the record of what you’ve finished right.', first: 'Open the project and check one session.' },
    session: { title: '{title}', body: '{project}', action: 'Continue project', source: 'Your current project', why: 'It’s the next part of your project.', first: 'Open the project and read this part once.' },
    unavailable: { title: 'Check your current learning', body: 'Some project records are unavailable. Open your courses to check the next step.', action: 'Open My Courses', source: 'Course records unavailable', why: 'We’d rather say so than guess your next step.', first: 'Open My Courses. If it still doesn’t load, tell your coach.' },
    unstarted: { title: '{project}', body: 'Open the project to try an activity or review feedback from your coach.', action: 'Open project', source: 'Your current project', why: 'It’s your project, and you haven’t started it yet.', first: 'Open it and look at the first stage. You don’t have to make anything yet.' },
    termProblem: { title: 'Write your How-might-we problem', body: 'Choose a problem inside the theme that affects people or the environment.', action: 'Open my term project', source: 'Your term project', why: 'A clear problem makes every later choice easier.', first: 'Name one person or place the problem affects.' },
    termEvidence: { title: 'Add a piece of evidence', body: 'A note, a link, a test result or an AI log all count.', action: 'Open my portfolio', source: 'Your term project', why: 'Evidence shows how your thinking changed.', first: 'Pick one thing you’ve already made or noticed.' },
    waiting: { title: 'Your coach is looking at {work}', body: 'Nothing is due from you right now.', action: 'Look at my work', source: 'Waiting for your coach', why: 'Looking back now makes the feedback easier to use.', first: 'Choose one thing you’d like to ask your coach about.' },
    joinClass: { title: 'Join your class', body: 'Type the class code your coach gave you. No code yet? You can still set a goal or explore.', action: 'Join my class', source: 'Getting started', why: 'Your class is where your projects and your coach are.', first: 'Find your class code, or ask your coach for it.' },
    firstGoal: { title: 'Choose something to work towards', body: 'It only takes a minute: answer a few short questions and pick one small first step.', action: 'Set my first goal', source: 'Your plan', why: 'A goal you choose helps SPARK suggest steps that fit you.', first: 'Think of one thing you’d like to get better at.' },
    lookBack: { title: 'Look back at what you’ve made', body: 'Your checklist has no remaining items. Review your evidence or plan another step.', action: 'Open my portfolio', source: 'A moment to reflect', why: 'Seeing what you’ve done helps you choose what comes next.', first: 'Pick one piece of work and say what you like about it.' }
  },
  zh: {
    ui: { heading: '下一步', why: '为什么重要', time: '计划时间', first: '先做一小步', pause: '可以随时停下，之后再继续。', also: '你的教练也在看{work}。', yourWork: '你的作品', minutes: '{n} 分钟', hours: '{n} 小时', hour: '1 小时' },
    loadingGoals: { title: '正在查找你的下一步…', body: '正在加载你保存的学习计划。' },
    loadingCourses: { title: '正在查找你的下一个项目步骤…', body: '你的个人清单已完成。正在加载项目记录。' },
    revision: { title: '改进{work}', body: '教练看过你的作品，并建议做一处修改。', action: '查看反馈', source: '来自你的教练', why: '根据反馈修改，好的项目会变得更好。', first: '阅读反馈，选一处来修改。' },
    goalStep: { title: '{title}', body: '迈向你的目标：{goal}', action: '打开我的目标', source: '你的目标', why: '这是你自己选的目标，这一步会推动它。', first: '先把这一步需要的东西准备好。' },
    todayItem: { title: '{title}', body: '你为今天选的一件小事。', action: '打开我的计划', source: '你的计划', why: '这是你为今天选的。', first: '准备好需要的东西，然后开始。' },
    recheck: { title: '重新核对已完成的课节', body: '{project}的课节编号已更正。请确认你完成了哪些课节。', action: '打开项目', source: '你当前的项目', why: '这样你的完成记录才准确。', first: '打开项目，先核对一节。' },
    session: { title: '{title}', body: '{project}', action: '继续项目', source: '你当前的项目', why: '这是你项目的下一部分。', first: '打开项目，把这一部分读一遍。' },
    unavailable: { title: '查看你当前的学习', body: '部分项目记录暂时无法读取。请打开课程查看下一步。', action: '打开我的课程', source: '课程记录暂不可用', why: '我们宁可说明情况，也不猜测你的下一步。', first: '打开我的课程。如果仍无法加载，请告诉教练。' },
    unstarted: { title: '{project}', body: '打开项目，尝试一个活动或查看教练的反馈。', action: '打开项目', source: '你当前的项目', why: '这是你的项目，你还没有开始。', first: '打开它，看看第一阶段。现在还不用做任何东西。' },
    termProblem: { title: '写下你的“我们可以怎样”问题', body: '在主题中选一个影响人或环境的问题。', action: '打开学期项目', source: '你的学期项目', why: '问题清楚了，后面的选择会更容易。', first: '说出一个受影响的人或地方。' },
    termEvidence: { title: '添加一份证据', body: '笔记、链接、测试结果或 AI 记录都可以。', action: '打开我的作品集', source: '你的学期项目', why: '证据能展示你的想法如何变化。', first: '选一件你已经做过或注意到的事。' },
    waiting: { title: '教练正在看{work}', body: '现在没有需要你交的内容。', action: '看看我的作品', source: '等待教练', why: '现在回顾一下，之后更容易用好反馈。', first: '选一个你想问教练的问题。' },
    joinClass: { title: '加入你的班级', body: '输入教练给你的班级代码。还没有代码？你仍然可以设定目标或自由探索。', action: '加入我的班级', source: '开始使用', why: '你的项目和教练都在班级里。', first: '找到班级代码，或向教练索取。' },
    firstGoal: { title: '选一个你想努力的方向', body: '回答几个简短问题，再选一个小小的第一步。', action: '设定我的第一个目标', source: '你的计划', why: '你自己选的目标能帮助 SPARK 建议适合你的步骤。', first: '想一件你希望做得更好的事。' },
    lookBack: { title: '回顾你的作品', body: '你的清单已完成。回顾证据，或计划下一步。', action: '打开我的作品集', source: '回顾时刻', why: '看看做过的事，有助于决定接下来做什么。', first: '选一件作品，说说你喜欢它什么。' }
  },
  th: {
    ui: { heading: 'ก้าวต่อไปของคุณ', why: 'ทำไมสิ่งนี้สำคัญ', time: 'เวลาที่วางแผนไว้', first: 'เริ่มจากก้าวเล็ก ๆ', pause: 'หยุดพักแล้วกลับมาทำต่อได้', also: 'โค้ชกำลังดู {work} อยู่ด้วย', yourWork: 'งานของคุณ', minutes: '{n} นาที', hours: '{n} ชั่วโมง', hour: '1 ชั่วโมง' },
    loadingGoals: { title: 'กำลังหาก้าวต่อไปของคุณ…', body: 'กำลังโหลดแผนการเรียนที่บันทึกไว้' },
    loadingCourses: { title: 'กำลังหาขั้นต่อไปของโครงงาน…', body: 'รายการของคุณทำครบแล้ว กำลังโหลดข้อมูลโครงงาน' },
    revision: { title: 'ปรับปรุง {work}', body: 'โค้ชอ่านงานของคุณแล้วและแนะนำให้ปรับ', action: 'ดูคำแนะนำ', source: 'จากโค้ชของคุณ', why: 'การปรับงานตามคำแนะนำช่วยให้โครงงานดีขึ้น', first: 'อ่านคำแนะนำ แล้วเลือกปรับหนึ่งอย่าง' },
    goalStep: { title: '{title}', body: 'ก้าวหนึ่งสู่เป้าหมายของคุณ: {goal}', action: 'เปิดเป้าหมายของฉัน', source: 'เป้าหมายของคุณ', why: 'คุณเลือกเป้าหมายนี้เอง และก้าวนี้พาคุณไปข้างหน้า', first: 'เตรียมของที่ต้องใช้สำหรับขั้นนี้' },
    todayItem: { title: '{title}', body: 'สิ่งเล็ก ๆ ที่คุณเลือกทำวันนี้', action: 'เปิดแผนของฉัน', source: 'แผนของคุณ', why: 'คุณเลือกสิ่งนี้สำหรับวันนี้', first: 'เตรียมของที่ต้องใช้ แล้วเริ่มเลย' },
    recheck: { title: 'ตรวจสอบบทเรียนที่ทำเสร็จอีกครั้ง', body: 'หมายเลขบทเรียนของ {project} ได้รับการแก้ไข โปรดยืนยันว่าคุณทำบทใดเสร็จแล้ว', action: 'เปิดโครงงาน', source: 'โครงงานปัจจุบันของคุณ', why: 'เพื่อให้บันทึกสิ่งที่คุณทำเสร็จถูกต้อง', first: 'เปิดโครงงาน แล้วตรวจสอบหนึ่งบท' },
    session: { title: '{title}', body: '{project}', action: 'ทำโครงงานต่อ', source: 'โครงงานปัจจุบันของคุณ', why: 'นี่คือส่วนถัดไปของโครงงานคุณ', first: 'เปิดโครงงาน แล้วอ่านส่วนนี้หนึ่งรอบ' },
    unavailable: { title: 'ตรวจสอบการเรียนปัจจุบันของคุณ', body: 'ข้อมูลโครงงานบางส่วนใช้งานไม่ได้ เปิดคอร์สของคุณเพื่อดูขั้นต่อไป', action: 'เปิดคอร์สของฉัน', source: 'ข้อมูลคอร์สใช้งานไม่ได้', why: 'เราขอบอกตรง ๆ ดีกว่าเดาก้าวต่อไปของคุณ', first: 'เปิดคอร์สของฉัน ถ้ายังไม่โหลด ให้บอกโค้ช' },
    unstarted: { title: '{project}', body: 'เปิดโครงงานเพื่อลองทำกิจกรรมหรือดูคำแนะนำจากโค้ช', action: 'เปิดโครงงาน', source: 'โครงงานปัจจุบันของคุณ', why: 'นี่คือโครงงานของคุณที่ยังไม่ได้เริ่ม', first: 'เปิดดูขั้นแรกก่อน ยังไม่ต้องทำอะไร' },
    termProblem: { title: 'เขียนปัญหาแบบ “เราจะ…ได้อย่างไร”', body: 'เลือกปัญหาในธีมที่ส่งผลต่อผู้คนหรือสิ่งแวดล้อม', action: 'เปิดโครงงานประจำเทอม', source: 'โครงงานประจำเทอมของคุณ', why: 'ปัญหาที่ชัดเจนช่วยให้ตัดสินใจขั้นต่อไปง่ายขึ้น', first: 'บอกชื่อคนหรือสถานที่ที่ได้รับผลกระทบหนึ่งอย่าง' },
    termEvidence: { title: 'เพิ่มหลักฐานหนึ่งชิ้น', body: 'บันทึก ลิงก์ ผลการทดสอบ หรือบันทึกการใช้ AI ใช้ได้ทั้งหมด', action: 'เปิดแฟ้มผลงาน', source: 'โครงงานประจำเทอมของคุณ', why: 'หลักฐานแสดงให้เห็นว่าความคิดของคุณเปลี่ยนไปอย่างไร', first: 'เลือกหนึ่งอย่างที่คุณทำหรือสังเกตไว้แล้ว' },
    waiting: { title: 'โค้ชกำลังดู {work}', body: 'ตอนนี้ยังไม่มีอะไรที่คุณต้องส่ง', action: 'ดูผลงานของฉัน', source: 'กำลังรอโค้ช', why: 'การทบทวนตอนนี้ช่วยให้ใช้คำแนะนำได้ง่ายขึ้น', first: 'เลือกหนึ่งเรื่องที่อยากถามโค้ช' },
    joinClass: { title: 'เข้าร่วมชั้นเรียนของคุณ', body: 'พิมพ์รหัสชั้นเรียนที่โค้ชให้ไว้ ยังไม่มีรหัสใช่ไหม คุณยังตั้งเป้าหมายหรือสำรวจได้', action: 'เข้าร่วมชั้นเรียน', source: 'เริ่มต้นใช้งาน', why: 'โครงงานและโค้ชของคุณอยู่ในชั้นเรียน', first: 'หารหัสชั้นเรียน หรือขอจากโค้ช' },
    firstGoal: { title: 'เลือกสิ่งที่อยากมุ่งไปให้ถึง', body: 'ตอบคำถามสั้น ๆ ไม่กี่ข้อ แล้วเลือกก้าวแรกเล็ก ๆ', action: 'ตั้งเป้าหมายแรกของฉัน', source: 'แผนของคุณ', why: 'เป้าหมายที่คุณเลือกเองช่วยให้ SPARK แนะนำขั้นตอนที่เหมาะกับคุณ', first: 'นึกถึงหนึ่งอย่างที่อยากทำให้ดีขึ้น' },
    lookBack: { title: 'มองย้อนดูสิ่งที่คุณสร้าง', body: 'รายการของคุณทำครบแล้ว ทบทวนหลักฐานหรือวางแผนขั้นต่อไป', action: 'เปิดแฟ้มผลงาน', source: 'ช่วงเวลาทบทวน', why: 'การเห็นสิ่งที่ทำไปแล้วช่วยให้เลือกขั้นต่อไปได้', first: 'เลือกผลงานหนึ่งชิ้น แล้วบอกว่าชอบอะไรในนั้น' }
  }
};

export const fill = (text, vars = {}) => text.replace(/\{(\w+)\}/g, (match, key) => (vars[key] ?? match));

/** Card labels for a language, falling back to English. */
export const nextUi = (locale) => NEXT_TEXT[locale]?.ui || NEXT_TEXT.en.ui;

/** The same next action in another interface language. Author and coach words stay as written. */
export function localiseNext(next, locale) {
  const words = NEXT_TEXT[locale]?.[next?.id];
  if (!words || locale === 'en') return next;
  const vars = 'work' in next.vars ? { work: next.vars.work || NEXT_TEXT[locale].ui.yourWork } : next.vars;
  const out = { ...next };
  for (const key of ['title', 'body', 'action', 'source']) if (words[key]) out[key] = fill(words[key], vars);
  if (words.why && !next.whyFromAuthor) out.why = fill(words.why, vars);
  if (words.first && !next.firstFromAuthor) out.firstStep = fill(words.first, vars);
  return out;
}

/** Only for a length someone recorded. Returns '' for anything else, so nothing is ever invented. */
export function planLength(minutes, locale) {
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  const ui = nextUi(locale);
  if (minutes < 60 || minutes % 30) return fill(ui.minutes, { n: minutes });
  return minutes === 60 ? ui.hour : fill(ui.hours, { n: minutes / 60 });
}
