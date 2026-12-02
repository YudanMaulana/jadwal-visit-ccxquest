import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";
import { db, isFirebaseConfigured } from "../config/firebase";
import { APP_SETTINGS, getDefaultBatches } from "../config/settings";

/**
 * Checks whether a YYYY-MM-DD date string falls between today (inclusive)
 * and N years ahead (default: 2 years, inclusive).
 *
 * @param {string} dateString - Format 'YYYY-MM-DD'
 * @returns {boolean}
 */
export function isWithinDefaultWindow(dateString) {
  if (!dateString) return false;
  const [year, month, day] = dateString.split("-").map(Number);
  if (!year || !month || !day) return false;

  const targetDate = new Date(year, month - 1, day);
  targetDate.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const yearsAhead = APP_SETTINGS.defaultYearsAhead || 2;
  const maxDate = new Date(today.getFullYear() + yearsAhead, today.getMonth(), today.getDate());
  maxDate.setHours(0, 0, 0, 0);

  return targetDate >= today && targetDate <= maxDate;
}

/**
 * Fetches the schedule for a specific date (format: YYYY-MM-DD).
 * If Firestore is not connected or the document does not exist,
 * it returns the default available schedules for dates within 2 years ahead.
 * 
 * @param {string} dateString - Format 'YYYY-MM-DD'
 * @returns {Promise<{batches: Array, whatsappNumber: string, whatsappDisplay: string}>}
 */
export async function getScheduleByDate(dateString) {
  const fallbackBatches = isWithinDefaultWindow(dateString) ? getDefaultBatches() : [];

  // If Firestore is not configured, return default schedule within 2-year window
  if (!isFirebaseConfigured || !db) {
    console.log(`[Demo Mode] Firebase not configured, using default schedule for: ${dateString}`);
    return {
      batches: fallbackBatches,
      whatsappNumber: APP_SETTINGS.whatsappNumber,
      whatsappDisplay: APP_SETTINGS.whatsappDisplay
    };
  }

  try {
    const docRef = doc(db, "jadwal_kunjungan_ccxquest", dateString);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();
      console.log(`[Firestore] Loaded schedule for: ${dateString}`, data);
      
      return {
        batches: (data.batches && data.batches.length > 0) ? data.batches : fallbackBatches,
        whatsappNumber: data.whatsappNumber || APP_SETTINGS.whatsappNumber,
        whatsappDisplay: data.whatsappDisplay || APP_SETTINGS.whatsappDisplay
      };
    } else {
      // No document → automatically available (green) if within 2 years ahead
      console.log(`[Firestore] No custom schedule for: ${dateString}. Using default 2-year window.`);
      return {
        batches: fallbackBatches,
        whatsappNumber: APP_SETTINGS.whatsappNumber,
        whatsappDisplay: APP_SETTINGS.whatsappDisplay
      };
    }
  } catch (error) {
    console.error(`Error fetching schedule for ${dateString} from Firestore:`, error);
    return {
      batches: fallbackBatches,
      whatsappNumber: APP_SETTINGS.whatsappNumber,
      whatsappDisplay: APP_SETTINGS.whatsappDisplay
    };
  }
}

/**
 * Saves or updates the schedule for a specific date (format: YYYY-MM-DD).
 * 
 * @param {string} dateString - Format 'YYYY-MM-DD'
 * @param {{batches: Array, whatsappNumber: string, whatsappDisplay: string}} data
 * @returns {Promise<{success: boolean, error: any}>}
 */
export async function saveScheduleByDate(dateString, data) {
  if (!isFirebaseConfigured || !db) {
    console.warn("[Demo Mode] Save operation is mocked. Firebase is not configured.");
    return { success: true, mocked: true };
  }

  try {
    const docRef = doc(db, "jadwal_kunjungan_ccxquest", dateString);
    await setDoc(docRef, {
      batches: data.batches,
      whatsappNumber: data.whatsappNumber,
      whatsappDisplay: data.whatsappDisplay,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    
    console.log(`[Firestore] Saved schedule for: ${dateString}`);
    return { success: true };
  } catch (error) {
    console.error(`Error saving schedule for ${dateString} to Firestore:`, error);
    return { success: false, error };
  }
}

/**
 * Fetches all schedules in the collection to populate calendar indicators.
 * 
 * @returns {Promise<Object>} Map of YYYY-MM-DD date strings to schedule data
 */
export async function getAllSchedules() {
  if (!isFirebaseConfigured || !db) {
    console.log("[Demo Mode] Fetching empty schedules map");
    return {};
  }

  try {
    const querySnapshot = await getDocs(collection(db, "jadwal_kunjungan_ccxquest"));
    const schedules = {};
    querySnapshot.forEach((doc) => {
      schedules[doc.id] = doc.data();
    });
    console.log(`[Firestore] Loaded ${Object.keys(schedules).length} schedules for calendar.`);
    return schedules;
  } catch (error) {
    console.error("Error fetching all schedules from Firestore:", error);
    return {};
  }
}

/**
 * Deletes/Resets the schedule configuration for a specific date.
 * 
 * @param {string} dateString - Format 'YYYY-MM-DD'
 * @returns {Promise<{success: boolean, error: any}>}
 */
export async function deleteScheduleByDate(dateString) {
  if (!isFirebaseConfigured || !db) {
    console.log(`[Demo Mode] Reset schedule (deleted) for: ${dateString}`);
    return { success: true, mocked: true };
  }

  try {
    const docRef = doc(db, "jadwal_kunjungan_ccxquest", dateString);
    await deleteDoc(docRef);
    console.log(`[Firestore] Deleted custom schedule for: ${dateString}`);
    return { success: true };
  } catch (error) {
    console.error(`Error deleting schedule for ${dateString} from Firestore:`, error);
    return { success: false, error };
  }
}

