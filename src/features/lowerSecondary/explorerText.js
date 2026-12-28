/**
 * Words for My Day and the page headings in English, Chinese and Thai. The other
 * three sections' cards are still in English (docs/explorer/BACKLOG.md). The Thai
 * and Chinese need a fluent speaker's check before any learner sees them.
 */
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { fill } from '../dashboard/nextActionText.js';

export const EXPLORER_TEXT = {
  en: {
    journey: 'Your journey in {project}', stageOf: 'Stage {n} of {total}', stageDone: 'finished', sessionsDone: '{done} of {total} sessions marked complete', stagesShow: 'See all stages', stagesHide: 'Hide stages',
    finishStage: 'Stage {n} of {total}, finished', finishAll: 'All {total} stages, finished', finishTitle: 'You finished {stage}', finishText: 'You’ve marked every session in this stage complete.', finishAllText: 'You’ve marked every session in this project complete.', finishNext: 'Up next: {next}', finishWork: 'See my work', finishDid: 'What you did',
    hi: 'Hi', hiName: 'Hi, {name}',
    quest: 'My Quest', questSub: 'Your plan for today, and the projects you’re working on.',
    universe: 'My Universe', universeSub: 'Where will your curiosity take you?',
    progress: 'My Progress', progressSub: 'Your work, your feedback and how you’re growing.',
    more: 'More you can do, if you want to', explore: 'Explore', exploreText: 'Search a topic, skill or project you’re curious about.',
    create: 'Create', createText: 'Add something you’ve made to your portfolio.', collect: 'Collect: {evidence}',
    reflect: 'Reflect', reflectText: 'What are you proud of? Write it down in your portfolio.',
    done: 'Done today', doneNone: 'What you tick off today shows here.', plan: 'See my plan',
    stripText: 'Places to explore, create and grow across the ideas you love.', stripGo: 'Explore my universe',
    science: 'Science', design: 'Design', technology: 'Technology',
    coach: 'From my coach', coachLoading: 'Loading your feedback…', coachNone: 'No feedback yet. When your coach writes back about your work, it shows here.',
    approved: 'Approved', change: 'Change suggested', work: 'Your work', open: 'Open this project',
    edmentum: 'Edmentum courses', edmentumError: 'Your Edmentum courses can’t be shown right now.', edmentumNone: 'Your account is linked. Your courses show here when your coach adds them.', edmentumProgress: '{n}% complete', edmentumNoProgress: 'No progress recorded yet', edmentumOpen: 'Open course'
  },
  zh: {
    journey: '你在“{project}”的旅程', stageOf: '第 {n} 阶段，共 {total} 个', stageDone: '已完成', sessionsDone: '共 {total} 节，已完成 {done} 节', stagesShow: '查看所有阶段', stagesHide: '收起阶段',
    finishStage: '第 {n} 阶段（共 {total} 个）已完成', finishAll: '全部 {total} 个阶段已完成', finishTitle: '你完成了“{stage}”', finishText: '你已把这个阶段的每一节都标记为完成。', finishAllText: '你已把这个项目的每一节都标记为完成。', finishNext: '接下来：{next}', finishWork: '查看我的作品', finishDid: '你做了这些',
    hi: '你好', hiName: '你好，{name}',
    quest: '我的任务', questSub: '今天的计划，以及你正在做的项目。',
    universe: '我的宇宙', universeSub: '你的好奇心会带你去哪里？',
    progress: '我的进步', progressSub: '你的作品、收到的反馈，以及你的成长。',
    more: '如果你愿意，还可以做这些', explore: '探索', exploreText: '搜索你好奇的主题、技能或项目。',
    create: '创作', createText: '把你做的东西加到作品集里。', collect: '收集：{evidence}',
    reflect: '反思', reflectText: '你为什么感到自豪？写在你的作品集里。',
    done: '今天完成的', doneNone: '你今天勾选完成的内容会显示在这里。', plan: '查看我的计划',
    stripText: '在你喜欢的领域里探索、创作和成长。', stripGo: '探索我的宇宙',
    science: '科学', design: '设计', technology: '技术',
    coach: '教练的反馈', coachLoading: '正在加载反馈…', coachNone: '还没有反馈。教练回复你的作品后，会显示在这里。',
    approved: '已通过', change: '建议修改', work: '你的作品', open: '打开这个项目',
    edmentum: 'Edmentum 课程', edmentumError: '目前无法显示你的 Edmentum 课程。', edmentumNone: '你的账户已关联。教练添加课程后，会显示在这里。', edmentumProgress: '已完成 {n}%', edmentumNoProgress: '还没有进度记录', edmentumOpen: '打开课程'
  },
  th: {
    journey: 'เส้นทางของคุณใน {project}', stageOf: 'ขั้นที่ {n} จาก {total}', stageDone: 'เสร็จแล้ว', sessionsDone: 'ทำเสร็จแล้ว {done} จาก {total} คาบ', stagesShow: 'ดูทุกขั้น', stagesHide: 'ซ่อนขั้นตอน',
    finishStage: 'ขั้นที่ {n} จาก {total} เสร็จแล้ว', finishAll: 'ครบทั้ง {total} ขั้นแล้ว', finishTitle: 'คุณทำ {stage} เสร็จแล้ว', finishText: 'คุณทำเครื่องหมายว่าทุกคาบในขั้นนี้เสร็จแล้ว', finishAllText: 'คุณทำเครื่องหมายว่าทุกคาบในโครงงานนี้เสร็จแล้ว', finishNext: 'ต่อไป: {next}', finishWork: 'ดูผลงานของฉัน', finishDid: 'สิ่งที่คุณได้ทำ',
    hi: 'สวัสดี', hiName: 'สวัสดี {name}',
    quest: 'ภารกิจของฉัน', questSub: 'แผนของวันนี้ และโครงงานที่คุณกำลังทำ',
    universe: 'จักรวาลของฉัน', universeSub: 'ความอยากรู้จะพาคุณไปที่ไหน',
    progress: 'ความก้าวหน้าของฉัน', progressSub: 'ผลงาน คำแนะนำที่ได้รับ และการเติบโตของคุณ',
    more: 'ถ้าอยากทำต่อ ยังมีสิ่งเหล่านี้', explore: 'สำรวจ', exploreText: 'ค้นหาหัวข้อ ทักษะ หรือโครงงานที่คุณสนใจ',
    create: 'สร้างสรรค์', createText: 'เพิ่มสิ่งที่คุณทำลงในแฟ้มผลงาน', collect: 'รวบรวม: {evidence}',
    reflect: 'ทบทวน', reflectText: 'คุณภูมิใจกับอะไร เขียนไว้ในแฟ้มผลงานของคุณ',
    done: 'ทำเสร็จวันนี้', doneNone: 'สิ่งที่คุณทำเสร็จวันนี้จะแสดงที่นี่', plan: 'ดูแผนของฉัน',
    stripText: 'ที่สำหรับสำรวจ สร้างสรรค์ และเติบโตกับสิ่งที่คุณชอบ', stripGo: 'สำรวจจักรวาลของฉัน',
    science: 'วิทยาศาสตร์', design: 'การออกแบบ', technology: 'เทคโนโลยี',
    coach: 'จากโค้ชของฉัน', coachLoading: 'กำลังโหลดคำแนะนำ…', coachNone: 'ยังไม่มีคำแนะนำ เมื่อโค้ชตอบกลับเกี่ยวกับผลงานของคุณ จะแสดงที่นี่',
    approved: 'ผ่านแล้ว', change: 'แนะนำให้ปรับแก้', work: 'ผลงานของคุณ', open: 'เปิดโครงงานนี้',
    edmentum: 'วิชา Edmentum', edmentumError: 'ตอนนี้แสดงวิชา Edmentum ของคุณไม่ได้', edmentumNone: 'เชื่อมบัญชีของคุณแล้ว เมื่อโค้ชเพิ่มวิชา จะแสดงที่นี่', edmentumProgress: 'เสร็จแล้ว {n}%', edmentumNoProgress: 'ยังไม่มีบันทึกความก้าวหน้า', edmentumOpen: 'เปิดวิชา'
  }
};

export function useExplorerText() {
  const { locale } = useLocale();
  const words = EXPLORER_TEXT[locale] || EXPLORER_TEXT.en;
  return (key, vars) => fill(words[key] ?? EXPLORER_TEXT.en[key], vars);
}
