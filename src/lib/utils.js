import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
    return twMerge(clsx(inputs));
}

/**
 * Converts a standard Google Drive sharing link to a direct image link
 */
export function getDriveDirectLink(url) {
    if (!url) return url;
    // Check for both drive.google.com and docs.google.com
    if (!url.includes('drive.google.com') && !url.includes('docs.google.com')) return url;

    // Extract file ID
    // Support formats: /d/[ID]/, id=[ID], /u/[number]/d/[ID]/
    const match = url.match(/\/d\/(.+?)\/|id=(.+?)(&|$)/);
    const fileId = match ? (match[1] || match[2]) : null;

    if (fileId) {
        // Using lh3.googleusercontent.com/d/[ID] is highly reliable for images
        return `https://lh3.googleusercontent.com/d/${fileId}`;
    }

    return url;
}
