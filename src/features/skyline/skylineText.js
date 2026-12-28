/**
 * Skyline's words in English, Chinese and Thai. The Chinese and Thai need a fluent
 * speaker's check before any learner sees them.
 */
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { fill } from '../dashboard/nextActionText.js';

export const SKYLINE_TEXT = {
  en: {
    today: 'Today', projects: 'Projects', portfolio: 'Portfolio', future: 'Future', ask: 'Ask my coach', account: 'Account', signOut: 'Sign out',
    morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening', named: '{hello}, {name}',
    week: 'This week', plan: 'Plan my week', nothing: 'Nothing planned', weekLoading: 'Loading your plan…', weekEmpty: 'Nothing has a date yet. Add dates to your goals and they show here.',
    earlier: 'Planned for {date}: {work}', earlierMore: 'and {n} more', newDate: 'Finish it or choose a new date',
    myProjects: 'My projects', projectsLoading: 'Loading your projects…', projectsNone: 'You don’t have a project yet. Your coach can add one, or you can choose your own.', projectsFind: 'Find a project', retry: 'Try again',
    projectsError: 'Your projects could not be loaded.', stage: 'Stage {n} of {total}:', finished: 'Every session is marked complete.', unstarted: 'Not started yet.', recheck: 'Session numbers were corrected. Open the project to check which ones you’ve finished.', unavailable: 'Progress could not be loaded right now.', sessions: '{done} of {total} sessions marked complete', open: 'Open project',
    coach: 'From your coach', coachLoading: 'Loading your feedback…', coachNone: 'No feedback yet. When your coach writes back about your work, it shows here.', on: 'On {work}', yourWork: 'your work', reply: 'Open this work',
    showcase: 'Ready to showcase', ready: '{done} of {total} parts ready', readyNone: 'Start your term project in PBL Studio and this shows what is ready for your showcase.', missing: 'See what is missing', allReady: 'See my portfolio', start: 'Open PBL Studio',
    skyTitle: 'Your sky', skyLit: 'Every bright star is a step you finished.', skyUnlit: 'Finish a step to light your first star.', skyEmpty: 'Set a goal and its steps appear here as stars.', skyLoading: 'Loading your sky…', skyRecent: 'Latest stars', skyGoals: 'See my goals', skyStart: 'Set a goal',
    courses: 'My courses', coursesError: 'Your Edmentum courses can’t be shown right now.', coursesNone: 'Your account is linked. Your courses show here when your coach adds them.', progress: '{n}% complete', noProgress: 'No progress recorded yet', openCourse: 'Open course'
  },
  zh: {
    today: '今天', projects: '项目', portfolio: '作品集', future: '未来', ask: '问教练', account: '账户', signOut: '退出登录',
    morning: '早上好', afternoon: '下午好', evening: '晚上好', named: '{name}，{hello}',
    week: '本周', plan: '安排我的一周', nothing: '没有安排', weekLoading: '正在加载你的计划…', weekEmpty: '还没有设定日期。给你的目标加上日期，就会显示在这里。',
    earlier: '原定于 {date}：{work}', earlierMore: '以及另外 {n} 项', newDate: '完成它，或选一个新日期',
    myProjects: '我的项目', projectsLoading: '正在加载你的项目…', projectsNone: '你还没有项目。教练可以为你添加，你也可以自己选择。', projectsFind: '找一个项目', retry: '重试',
    projectsError: '无法加载你的项目。', stage: '第 {n} 阶段，共 {total} 个：', finished: '每一节都已标记为完成。', unstarted: '还没有开始。', recheck: '课节编号已更正。打开项目，确认你完成了哪些。', unavailable: '目前无法加载进度。', sessions: '共 {total} 节，已完成 {done} 节', open: '打开项目',
    coach: '教练的反馈', coachLoading: '正在加载反馈…', coachNone: '还没有反馈。教练回复你的作品后，会显示在这里。', on: '关于{work}', yourWork: '你的作品', reply: '打开这份作品',
    showcase: '展示准备情况', ready: '共 {total} 项，已准备好 {done} 项', readyNone: '在 PBL Studio 开始你的学期项目，这里会显示展示已准备好的部分。', missing: '看看还缺什么', allReady: '查看我的作品集', start: '打开 PBL Studio',
    skyTitle: '你的星空', skyLit: '每颗亮星都是你完成的一步。', skyUnlit: '完成一个步骤，点亮你的第一颗星。', skyEmpty: '设定一个目标，它的步骤会变成这里的星星。', skyLoading: '正在加载你的星空…', skyRecent: '最近点亮的星', skyGoals: '查看我的目标', skyStart: '设定目标',
    courses: '我的课程', coursesError: '目前无法显示你的 Edmentum 课程。', coursesNone: '你的账户已关联。教练添加课程后，会显示在这里。', progress: '已完成 {n}%', noProgress: '还没有进度记录', openCourse: '打开课程'
  },
  th: {
    today: 'วันนี้', projects: 'โครงงาน', portfolio: 'แฟ้มผลงาน', future: 'อนาคต', ask: 'ถามโค้ช', account: 'บัญชี', signOut: 'ออกจากระบบ',
    morning: 'สวัสดีตอนเช้า', afternoon: 'สวัสดีตอนบ่าย', evening: 'สวัสดีตอนเย็น', named: '{hello} {name}',
    week: 'สัปดาห์นี้', plan: 'วางแผนสัปดาห์ของฉัน', nothing: 'ไม่มีแผน', weekLoading: 'กำลังโหลดแผนของคุณ…', weekEmpty: 'ยังไม่มีสิ่งที่กำหนดวันไว้ เพิ่มวันที่ให้เป้าหมายของคุณ แล้วจะแสดงที่นี่',
    earlier: 'วางแผนไว้วันที่ {date}: {work}', earlierMore: 'และอีก {n} อย่าง', newDate: 'ทำให้เสร็จ หรือเลือกวันใหม่',
    myProjects: 'โครงงานของฉัน', projectsLoading: 'กำลังโหลดโครงงานของคุณ…', projectsNone: 'คุณยังไม่มีโครงงาน โค้ชเพิ่มให้ได้ หรือคุณเลือกเองก็ได้', projectsFind: 'หาโครงงาน', retry: 'ลองอีกครั้ง',
    projectsError: 'โหลดโครงงานของคุณไม่ได้', stage: 'ขั้นที่ {n} จาก {total}:', finished: 'ทำเครื่องหมายครบทุกคาบแล้ว', unstarted: 'ยังไม่ได้เริ่ม', recheck: 'มีการแก้ไขหมายเลขคาบ เปิดโครงงานเพื่อตรวจว่าคุณทำคาบไหนเสร็จแล้ว', unavailable: 'ตอนนี้โหลดความก้าวหน้าไม่ได้', sessions: 'ทำเสร็จแล้ว {done} จาก {total} คาบ', open: 'เปิดโครงงาน',
    coach: 'จากโค้ชของคุณ', coachLoading: 'กำลังโหลดคำแนะนำ…', coachNone: 'ยังไม่มีคำแนะนำ เมื่อโค้ชตอบกลับเกี่ยวกับผลงานของคุณ จะแสดงที่นี่', on: 'เกี่ยวกับ {work}', yourWork: 'ผลงานของคุณ', reply: 'เปิดผลงานนี้',
    showcase: 'พร้อมนำเสนอ', ready: 'พร้อมแล้ว {done} จาก {total} ส่วน', readyNone: 'เริ่มโครงงานประจำเทอมใน PBL Studio แล้วที่นี่จะแสดงส่วนที่พร้อมนำเสนอ', missing: 'ดูว่ายังขาดอะไร', allReady: 'ดูแฟ้มผลงานของฉัน', start: 'เปิด PBL Studio',
    skyTitle: 'ท้องฟ้าของคุณ', skyLit: 'ดาวที่สว่างทุกดวงคือขั้นตอนที่คุณทำเสร็จ', skyUnlit: 'ทำให้เสร็จหนึ่งขั้นตอนเพื่อจุดดาวดวงแรกของคุณ', skyEmpty: 'ตั้งเป้าหมาย แล้วขั้นตอนจะแสดงที่นี่เป็นดวงดาว', skyLoading: 'กำลังโหลดท้องฟ้าของคุณ…', skyRecent: 'ดาวล่าสุด', skyGoals: 'ดูเป้าหมายของฉัน', skyStart: 'ตั้งเป้าหมาย',
    courses: 'วิชาของฉัน', coursesError: 'ตอนนี้แสดงวิชา Edmentum ของคุณไม่ได้', coursesNone: 'เชื่อมบัญชีของคุณแล้ว เมื่อโค้ชเพิ่มวิชา จะแสดงที่นี่', progress: 'เสร็จแล้ว {n}%', noProgress: 'ยังไม่มีบันทึกความก้าวหน้า', openCourse: 'เปิดวิชา'
  }
};

export function useSkylineText() {
  const { locale } = useLocale();
  const words = SKYLINE_TEXT[locale] || SKYLINE_TEXT.en;
  return (key, vars) => fill(words[key] ?? SKYLINE_TEXT.en[key], vars);
}
