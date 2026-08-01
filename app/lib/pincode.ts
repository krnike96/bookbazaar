// app/lib/pincode.ts

interface PincodeResponse {
  valid: boolean;
  city?: string;
  state?: string;
  district?: string;
  error?: string;
}

/**
 * Verifies a pincode using the postal API and returns city/state info.
 * @param pincode - 6-digit string
 * @returns { valid: boolean, city?: string, state?: string, district?: string, error?: string }
 */
export async function verifyPincode(pincode: string): Promise<PincodeResponse> {
  // Validate format
  if (!pincode || pincode.length !== 6) {
    return { valid: false, error: 'PIN code must be 6 digits.' };
  }
  if (!/^\d{6}$/.test(pincode)) {
    return { valid: false, error: 'PIN code must contain only digits.' };
  }

  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
    const data = await response.json();

    if (data && data.length > 0 && data[0].Status === 'Success') {
      const postOffice = data[0].PostOffice[0];
      if (postOffice) {
        return {
          valid: true,
          city: postOffice.District || postOffice.City || postOffice.Name,
          state: postOffice.State,
          district: postOffice.District,
        };
      } else {
        return { valid: false, error: 'No post office found for this PIN code.' };
      }
    } else {
      return { valid: false, error: 'PIN code not found in postal directory.' };
    }
  } catch (error) {
    console.error('Pincode API Error:', error);
    return { valid: false, error: 'Network error while verifying PIN code. Please try again.' };
  }
}