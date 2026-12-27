import { SolarReviewRehearsal } from './SolarReviewRehearsal.jsx';
import {SparkReviewDesk} from '../../src/features/sparkTutor/SparkReviewDesk.jsx';
import React from 'react';
import {createRoot} from 'react-dom/client';
import {auth} from '../../src/firebase.js';
import {LocaleProvider} from '../../src/app/i18n/LocaleProvider.jsx';
import {ProgramDetail} from '../../src/features/pbl/programs/ProgramDetail.jsx';
import {EvaluationDeskView} from '../../src/features/coach/evaluation/EvaluationDeskView.jsx';
import '../../src/features/coach/studio/coachStudio.css';
import '../../src/features/pbl/programs/missionCockpit.css';
const uid=auth.currentUser.uid;
const classIds=['garden','city'];
createRoot(document.getElementById('root')).render(<LocaleProvider><div className="gh-app" data-theme="light">
{new URLSearchParams(location.search).has('solar')?<SolarReviewRehearsal/>:uid==='demo-coach'?<div className="cp-studio"><SparkReviewDesk/><EvaluationDeskView coachUser={{uid,classIds,displayName:'Coach Ploy'}}/></div>:
<ProgramDetail section="plan" programId={location.search==='?hex'?'hex-city-thailand-2026':'ecocool-smart-garden-2026'} uid={uid} classIds={classIds} isCoach={false}/>}
</div></LocaleProvider>);
import '../../src/features/admin/admin.css';
import '../../src/features/pbl/pbl.css';
import '../../src/features/pbl/programs/programs.css';
