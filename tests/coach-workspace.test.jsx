// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
vi.mock('../src/firebase.js', () => ({
  usingEmulators:false,
  auth:{currentUser:{uid:'coach-1',displayName:'Sara',getIdTokenResult:vi.fn()}}, db:{},
  getDoc:vi.fn(), getDocs:vi.fn(), setDoc:vi.fn(),
  doc:(_db,...parts)=>parts.join('/'), collection:(_db,...parts)=>parts.join('/'),
  query:(ref,filter)=>({ref,filter}), where:(field,op,value)=>({field,op,value})
}));
vi.mock('../src/features/community/CommunityFeed.jsx', () => ({CommunityFeed:()=>null}));
vi.mock('../src/features/school/SchoolLearningPanel.jsx', () => ({SchoolLearningPanel:()=>null}));
vi.mock('../src/services/api/apiClient.js', () => ({schoolRequest:vi.fn()}));
import { auth, getDoc, getDocs, setDoc } from '../src/firebase.js';
import { schoolRequest } from '../src/services/api/apiClient.js';
import { CoachWorkspace } from '../src/features/coach/CoachWorkspace.jsx';
import { LearnerFeedback } from '../src/features/coach/LearnerFeedback.jsx';
import { LocaleProvider } from '../src/app/i18n/LocaleProvider.jsx';
import { StudentInviteDialog, StudentSetupLink } from '../src/features/coach/StudentInviteDialog.jsx';
import { menuFor } from '../src/features/shell/Sidebar.jsx';

let host, root;
const snapshot = values => ({docs:values.map(([id,value])=>({id,data:()=>value}))});
beforeEach(() => {
  vi.resetAllMocks();
  schoolRequest.mockResolvedValue({items:[]});
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  auth.currentUser.getIdTokenResult.mockResolvedValue({claims:{role:'teacher',classIds:['class-1']}});
  getDoc.mockResolvedValue({exists:()=>true,data:()=>({name:'Pilot class'})});
  getDocs.mockResolvedValue(snapshot([]));
  HTMLDialogElement.prototype.showModal = function() { this.open = true; };
});
afterEach(async () => { await act(async()=>root.unmount()); host.remove(); delete globalThis.IS_REACT_ACT_ENVIRONMENT; });
const render = node => act(async()=>root.render(<LocaleProvider>{node}</LocaleProvider>));
const input = async (element,value) => act(async()=>{
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype,'value').set.call(element,value);
  element.dispatchEvent(new Event('input',{bubbles:true}));
});

describe('coach workspace pilot fixes', () => {
  it('shows a real load error when every roster batch fails', async () => {
    schoolRequest.mockImplementation(async (_method, path) => {
      if (String(path).startsWith('/api/coach/students/roster')) {
        throw { code: 'permission-denied', message: 'Forbidden' };
      }
      return { items: [] };
    });
    await render(<CoachWorkspace coachUser={{uid:'coach-1'}} />);
    expect(host.textContent).toContain('Class records are unavailable');
    expect(host.textContent).not.toContain('No learners found');
    expect(getDocs).not.toHaveBeenCalled();
  });
  it('labels partial rosters and totals as incomplete', async () => {
    auth.currentUser.getIdTokenResult.mockResolvedValue({claims:{role:'teacher',classIds:Array.from({length:11},(_,i)=>`class-${i}`)}});
    let rosterCalls = 0;
    schoolRequest.mockImplementation(async (_method, path) => {
      if (String(path).startsWith('/api/coach/students/roster')) {
        rosterCalls += 1;
        if (rosterCalls === 2) throw { code: 'unavailable', message: 'Temporary error' };
        return { items: [] };
      }
      return { items: [] };
    });
    await render(<CoachWorkspace coachUser={{uid:'coach-1'}} />);
    expect(host.textContent).toContain('Learners loaded (incomplete)');
    expect(host.textContent).toContain('Some class rosters could not be loaded');
    expect(rosterCalls).toBe(2);
    expect(getDocs).not.toHaveBeenCalled();
  });
  it('does not query with class assignments supplied only by the UI profile', async () => {
    auth.currentUser.getIdTokenResult.mockResolvedValue({claims:{role:'teacher',classIds:[]}});
    await render(<CoachWorkspace coachUser={{uid:'coach-1',classIds:['forged']}} />);
    expect(schoolRequest).not.toHaveBeenCalledWith('GET', expect.stringContaining('/api/coach/students/roster'));
    expect(getDocs).not.toHaveBeenCalled();
    expect(host.textContent).toContain('class access needs checking');
  });
  it('preserves failed feedback drafts and saves a retry only once in history', async () => {
    setDoc.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
    await render(<LearnerFeedback learnerUid="anna" workId="pbl-pilot" />);
    await input(host.querySelector('textarea'),'Try measuring the result.');
    await act(async()=>host.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
    expect(host.textContent).toContain('Feedback was not saved');
    expect(host.querySelector('textarea').value).toBe('Try measuring the result.');
    await act(async()=>host.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
    expect(setDoc.mock.calls[0][0]).toBe(setDoc.mock.calls[1][0]);
    expect(host.textContent).toContain('Feedback saved.');
    expect(host.querySelectorAll('article')).toHaveLength(1);
    expect(setDoc.mock.calls[1][1]).toMatchObject({coachId:'coach-1',workId:'pbl-pilot'});
  });
  it('uses verified class choices and never requests a shared password', async () => {
    schoolRequest.mockResolvedValueOnce({items:[{id:'class-1',name:'Pilot class'}]}).mockResolvedValueOnce({student:{displayName:'Anna',groupName:'Pilot class'},setupLink:'https://example.test/setup',delivery:'manual'});
    const onCreated = vi.fn();
    await render(<StudentInviteDialog onCreated={onCreated} onClose={()=>{}} />);
    expect(host.querySelector('input[type=password]')).toBeNull();
    await input(host.querySelector('[name=displayName]'),'Anna');
    await input(host.querySelector('[name=email]'),'anna@pilot.test');
    await act(async()=>{ const field=host.querySelector('[name=ageBand]'); field.value='16-18'; field.dispatchEvent(new Event('change',{bubbles:true})); });
    await act(async()=>host.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
    expect(schoolRequest).toHaveBeenLastCalledWith('POST','/api/coach/students',{body:{displayName:'Anna',email:'anna@pilot.test',classId:'class-1',ageBand:'16-18'}});
    expect(host.textContent).toContain('No email has been sent');
    expect(onCreated).toHaveBeenCalledTimes(1);
  });
  it('recovers a private setup link without creating another student', async () => {
    schoolRequest.mockResolvedValueOnce({setupLink:'https://example.test/setup',delivery:'manual'});
    await render(<StudentSetupLink learnerUid="anna" />);
    await act(async()=>host.querySelector('button').click());
    expect(schoolRequest).toHaveBeenCalledWith('POST','/api/coach/students/anna/setup-link',{body:{}});
    expect(host.querySelector('input').value).toBe('https://example.test/setup');
    expect(host.textContent).toContain('No email has been sent');
  });
  it('automatically derives cohort-wls and ageBand 13-15 when grade 7 is selected', async () => {
    schoolRequest.mockResolvedValueOnce({items:[{id:'class-1',name:'Year 7 Climate'}]}).mockResolvedValueOnce({student:{displayName:'Leo',groupName:'Year 7 Climate'},setupLink:'https://example.test/setup'});
    await render(<StudentInviteDialog onCreated={()=>{}} onClose={()=>{}} />);
    await input(host.querySelector('[name=displayName]'),'Leo');
    await input(host.querySelector('[name=email]'),'leo@school.edu');
    await act(async()=>{
      const gradeField = host.querySelector('[name=gradeLevel]');
      gradeField.value = '7';
      gradeField.dispatchEvent(new Event('change',{bubbles:true}));
    });
    expect(host.querySelector('[name=ageBand]').value).toBe('13-15');
    await act(async()=>host.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
    expect(schoolRequest).toHaveBeenLastCalledWith('POST','/api/coach/students',{
      body: {
        displayName: 'Leo',
        email: 'leo@school.edu',
        classId: 'class-1',
        ageBand: '13-15',
        gradeLevel: 7,
        cohortId: 'cohort-wls'
      }
    });
  });
  it('includes messages in the coach sidebar navigation', () => {
    const coachMenu = menuFor('coach');
    const allItems = coachMenu.flatMap(section => section.items);
    const messagesItem = allItems.find(item => item.key === 'messages');
    expect(messagesItem).toBeDefined();
    expect(messagesItem.href).toBe('#/messages');
    expect(messagesItem.label).toBe('nav.messages');
  });
  it('saves coach work ratings adhering to work_rating schema without feedbackText', async () => {
    setDoc.mockResolvedValueOnce(undefined);
    await render(<LearnerFeedback learnerUid="anna" workId="pbl-pilot" />);
    const starBtn = host.querySelector('button[aria-label="Rate 4 of 5 stars"]');
    expect(starBtn).toBeDefined();
    await act(async () => {
      starBtn.click();
    });
    expect(setDoc).toHaveBeenCalledWith('users/anna/feedback/rating_coach-1', expect.objectContaining({
      coachId: 'coach-1',
      coachName: 'Sara',
      rating: 4,
      type: 'work_rating',
      workId: 'pbl-pilot'
    }));
    // Crucial for firestore.rules: feedbackText must not be present on work_rating
    const payload = setDoc.mock.calls[0][1];
    expect(payload.feedbackText).toBeUndefined();
    expect(payload.rating).toBe(4);
    expect(host.textContent).toContain('Rating saved (4 of 5)');
  });
  it('delivers unified Today home with pending reviews, project check-ins, messages, and no legacy management tools', async () => {
    schoolRequest.mockImplementation(async (_method, path) => {
      if (String(path).startsWith('/api/coach/students/roster')) {
        return { items: [{ uid: 'learner-1', role: 'student', displayName: 'Alex', classIds: ['class-1'], status: 'pending' }] };
      }
      return { items: [] };
    });
    getDocs.mockResolvedValueOnce(snapshot([])); // activityProgress
    await render(<CoachWorkspace coachUser={{ uid: 'coach-1' }} />);
    // Verify Today section is active
    expect(host.textContent).toContain('Today');
    expect(host.textContent).toContain('Pending Reviews & Setup');
    expect(host.textContent).toContain('Project check-ins');
    expect(host.textContent).toContain('0 awaiting review');
    expect(host.textContent).toContain('Learner Messages');
    // Verify legacy Management tools button is retired
    expect(host.textContent).not.toContain('Management tools');
  });
  it('renders Studio Supervision section with 8-stage PBL cycle tracking', async () => {
    schoolRequest.mockImplementation(async (_method, path) => {
      if (String(path).startsWith('/api/coach/students/roster')) {
        return { items: [{ uid: 'learner-1', role: 'student', displayName: 'Maya', classIds: ['class-1'], status: 'active', currentStageIndex: 2, avatar: { mode: 'character', character: 'fox', eyes: 'happy' } }] };
      }
      return { items: [{ classId: 'class-1', studentId: 'learner-1', status: 'pending' }] };
    });
    getDocs.mockResolvedValueOnce(snapshot([]));
    await render(<CoachWorkspace coachUser={{ uid: 'coach-1' }} />);
    const supervisionBtn = Array.from(host.querySelectorAll('nav.cw-sections button')).find(b => b.textContent.includes('Studio Supervision'));
    expect(supervisionBtn).toBeDefined();
    await act(async () => {
      supervisionBtn.click();
    });
    expect(host.textContent).toContain('Learner Progress & 8-Stage PBL Cycle');
    expect(host.textContent).toContain('Maya');
    expect(host.textContent).toContain('Ideation');
    expect(host.textContent).toContain('Submission Pending');
  });
});
