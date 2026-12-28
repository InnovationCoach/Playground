/**
 * Starts the Spark AI Assistant for a signed-in learner and tells it which
 * activity is open. It opens only when the learner asks for it: nothing here
 * watches clicks, pauses or time. Messages still go through the server's
 * safeguarding check, which is unchanged.
 */
import { SmartSENChatbot } from '../components/SEN/SmartSENChatbotVanilla.js';

export class SENIntegration {
  constructor(options = {}) {
    this.chatbot = options.senEnabled === false ? null : new SmartSENChatbot({
      userId: options.userId || 'anonymous',
      senEnabled: true,
      geminiEndpoint: options.geminiEndpoint || 'http://localhost:3001/api',
      containerId: 'sen-chatbot-container',
      // The top bar has the one assistant button, so nothing floats over the page.
      floatingButton: false
    });
  }

  startActivity(activityId, activityTitle) {
    this.chatbot?.setCurrentTask(activityId, activityTitle);
  }

  /** `returnFocusTo`: where the keyboard goes back to on closing, if the pressed button is gone by then. */
  manualHelpTrigger(returnFocusTo) {
    this.chatbot?.open(returnFocusTo);
  }
}

/** The app-wide instance, on window for the activity host. */
window.senIntegration = null;

export function initializeSENGlobally(options = {}) {
  try {
    window.senIntegration = new SENIntegration(options);
  } catch (error) {
    console.error('[SparkAssistant] Could not start:', error.message);
    window.senIntegration = null;
  }
  window.dispatchEvent(new CustomEvent('spark:assistant-ready'));
  return window.senIntegration;
}

export default SENIntegration;
