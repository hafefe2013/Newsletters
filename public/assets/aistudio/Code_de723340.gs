const SHEET_ID = '15q9FifA_JZ6LyN5iYfcG5kj1vWg24nZiJT2K29qu0A4'; // ID ของ Google Sheet ของคุณ
const FOLDER_ID = '1mdv9hUbZ_40H-fUi_TtUDfMaeoXQGgHT'; // ID ของ Google Drive Folder ของคุณ
const SHEET_NAME = 'Newsletters'; // ชื่อของชีทใน Google Sheet

// ตัวคั่นสำหรับเก็บ URL / File ID หลายค่าไว้ในเซลล์เดียวของ Google Sheet
// ใช้กับกรณีที่จดหมายข่าว 1 ฉบับ มีหลายไฟล์/หลายหน้า (รูปภาพหลายรูป หรือ PDF)
const MULTI_VALUE_DELIMITER = '||';

const PLACEHOLDER_IMAGE_URL = 'https://placehold.co/800x1100/006B5E/FFFFFF?text=No+Image';

// ประเภทไฟล์ที่อนุญาตให้อัปโหลด
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];

// **ข้อควรระวัง: การตรวจสอบสิทธิ์ใน Apps Script ถูกลบออกเพื่อให้เป็นไปตามคำขอ
// ที่จะใช้รหัสผ่านในฝั่ง Frontend เท่านั้น ซึ่งมีความปลอดภัยน้อยกว่า**
// หากต้องการความปลอดภัยสูงกว่านี้ ต้องกลับไปใช้การตรวจสอบอีเมลผู้ใช้ หรือ OAuth

function doGet(e) {
    const action = e.parameter.action;
    Logger.log("doGet action: " + action); // บันทึกการทำงานของ doGet

    if (action === 'getNewsletters') {
        return getNewsletters();
    } else if (action === 'getLatestNewsletters') {
        return getLatestNewsletters();
    } else if (action === 'getImage') { // เพิ่มเงื่อนไขสำหรับเรียกใช้ getImage
        return getImage(e);             // เรียกใช้ฟังก์ชัน getImage
    } else {
        // ไม่มีการส่งตัวแปร isStaff ไปยัง HTML template แล้ว
        return HtmlService.createTemplateFromFile('index').evaluate()
            .setTitle('ระบบจดหมายข่าว') // อัพเดทหัวข้อให้ตรงกับ index.html
            .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
    }
}

function doPost(e) {
    // **ข้อควรระวัง: ไม่มีการตรวจสอบสิทธิ์เจ้าหน้าที่ที่ฝั่ง Backend แล้ว**
    // การดำเนินการนี้จะถูกเรียกใช้โดยตรงหาก Frontend ส่งคำขอมา
    // การป้องกันสิทธิ์จะอยู่ที่ Frontend เท่านั้น (รหัสผ่าน Kwschool)
    // หากต้องการการป้องกันที่ดีขึ้น ควรนำ Logic การตรวจสอบสิทธิ์กลับมาที่นี่
    // หรือใช้ Firebase Authentication/OAuth

    const action = e.parameter.action;
    Logger.log("doPost action: " + action); // บันทึกการทำงานของ doPost

    if (action === 'addNewsletter') {
        return addNewsletter(e);
    } else if (action === 'editNewsletter') {
        return editNewsletter(e);
    } else if (action === 'deleteNewsletter') {
        return deleteNewsletter(e);
    } else {
        return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Invalid action' }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

/**
 * แปลงค่าที่เก็บไว้ในเซลล์ (คั่นด้วย MULTI_VALUE_DELIMITER) ให้เป็น array
 * รองรับข้อมูลเก่าที่เป็นค่าเดี่ยว (ไม่มีตัวคั่น) ด้วย
 * @param {string} value
 * @returns {string[]}
 */
function parseMultiValue(value) {
    if (value === null || value === undefined || value === '') return [];
    return value.toString().split(MULTI_VALUE_DELIMITER).map(v => v.trim()).filter(v => v.length > 0);
}

/**
 * รวม array ของค่า ให้เป็น string เดียวเพื่อเก็บลงเซลล์ Google Sheet
 * @param {string[]} arr
 * @returns {string}
 */
function joinMultiValue(arr) {
    return (arr || []).join(MULTI_VALUE_DELIMITER);
}

/**
 * สร้าง URL สำหรับแสดง/เปิดไฟล์ตามประเภทไฟล์
 * รูปภาพ -> URL แสดงรูปโดยตรง, PDF -> URL เปิดดูใน Google Drive Viewer
 * @param {string} fileId
 * @param {string} mimeType
 * @returns {string}
 */
function buildFileUrl(fileId, mimeType) {
    if (mimeType === 'application/pdf') {
        return `https://drive.google.com/file/d/${fileId}/view`;
    }
    return `https://lh3.googleusercontent.com/d/${fileId}`;
}

/**
 * อัปโหลดไฟล์ทั้งหมดที่ส่งมาจากฟอร์ม (รองรับหลายไฟล์/หลายหน้าในการบันทึกครั้งเดียว)
 * รองรับทั้งรูปภาพ (JPG/PNG) และ PDF
 * @param {GoogleAppsScript.Events.DoPost} e
 * @param {string} baseFileName ชื่อไฟล์หลักที่จะใช้ตั้งชื่อ (จะเติมเลขหน้าให้อัตโนมัติถ้ามีหลายไฟล์)
 * @returns {{imageUrls: string[], driveFileIds: string[]}}
 */
function uploadFilesFromRequest(e, baseFileName) {
    const imageUrls = [];
    const driveFileIds = [];

    if (!e.parameters.files || e.parameters.files.length === 0) {
        return { imageUrls, driveFileIds };
    }

    const filesData = e.parameters.files; // array ของ base64 string (1 ต่อไฟล์)
    const fileNamesRaw = e.parameters.fileNames || [];
    const fileTypesRaw = e.parameters.fileTypes || [];

    // ทำให้แน่ใจว่าเป็น array เสมอ แม้ส่งมาแค่ไฟล์เดียว
    const fileNames = Array.isArray(fileNamesRaw) ? fileNamesRaw : [fileNamesRaw];
    const fileTypes = Array.isArray(fileTypesRaw) ? fileTypesRaw : [fileTypesRaw];

    const folder = DriveApp.getFolderById(FOLDER_ID);
    const totalFiles = filesData.length;

    for (let idx = 0; idx < totalFiles; idx++) {
        const fileType = fileTypes[idx] || 'application/octet-stream';

        if (ALLOWED_MIME_TYPES.indexOf(fileType) === -1) {
            Logger.log("ข้ามไฟล์ที่ไม่รองรับ: " + fileType);
            continue; // ข้ามไฟล์ประเภทที่ไม่อนุญาต
        }

        const rawFileName = fileNames[idx] || 'file';
        const fileExtension = rawFileName.includes('.') ? rawFileName.split('.').pop() : (fileType === 'application/pdf' ? 'pdf' : 'jpg');

        // ถ้ามีหลายไฟล์ ให้เติมเลขหน้าต่อท้ายชื่อไฟล์ เช่น "2569-01, Issue 5 - หน้า 1.pdf"
        const pageSuffix = totalFiles > 1 ? ` - หน้า ${idx + 1}` : '';
        const fullFileName = `${baseFileName}${pageSuffix}.${fileExtension}`;

        const blob = Utilities.newBlob(Utilities.base64Decode(filesData[idx]), fileType, fullFileName);
        const file = folder.createFile(blob);

        // ตั้งค่าการแชร์ไฟล์ให้ทุกคนที่มีลิงก์สามารถดูได้
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

        imageUrls.push(buildFileUrl(file.getId(), fileType));
        driveFileIds.push(file.getId());
        Logger.log("อัปโหลดไฟล์สำเร็จ: " + fullFileName + " (" + fileType + "), ID: " + file.getId());
    }

    return { imageUrls, driveFileIds };
}

/**
 * ลบไฟล์ทั้งหมดใน Drive ตามรายการ File ID ที่ให้มา (ย้ายไปถังขยะ)
 * @param {string[]} fileIds
 */
function trashFiles(fileIds) {
    (fileIds || []).forEach(fileId => {
        if (!fileId) return;
        try {
            DriveApp.getFileById(fileId).setTrashed(true);
            Logger.log("ย้ายไฟล์ไปถังขยะ: " + fileId);
        } catch (err) {
            Logger.log("เกิดข้อผิดพลาดขณะลบไฟล์ " + fileId + ": " + err.message);
        }
    });
}

/**
 * สร้างชื่อไฟล์หลักจากชื่อจดหมายข่าว (ปี/เดือน/ฉบับที่)
 * @param {string} name
 * @returns {string}
 */
function buildBaseFileName(name) {
    const yearMatch = name.match(/ปี (\d+)/);
    const monthMatch = name.match(/ประจำเดือน (.+?) ปี/);
    const issueMatch = name.match(/ฉบับที่ (\d+)/);

    let yearAD = '';
    if (yearMatch && yearMatch[1]) {
        yearAD = (parseInt(yearMatch[1]) - 543).toString(); // แปลง พ.ศ. เป็น ค.ศ.
    }

    let monthName = '';
    if (monthMatch && monthMatch[1]) {
        monthName = monthMatch[1];
    }

    const monthMap = {
        "มกราคม": "01", "กุมภาพันธ์": "02", "มีนาคม": "03", "เมษายน": "04",
        "พฤษภาคม": "05", "มิถุนายน": "06", "กรกฎาคม": "07", "สิงหาคม": "08",
        "กันยายน": "09", "ตุลาคม": "10", "พฤศจิกายน": "11", "ธันวาคม": "12"
    };
    const monthNumber = monthMap[monthName] || 'XX';
    const issueNumber = issueMatch && issueMatch[1] ? issueMatch[1] : 'Unknown';

    return `${yearAD}-${monthNumber}, Issue ${issueNumber}`;
}

/**
 * ดึงข้อมูลจดหมายข่าวทั้งหมดจาก Google Sheet
 * @returns {GoogleAppsScript.Content.TextOutput} ข้อมูลจดหมายข่าวในรูปแบบ JSON
 */
function getNewsletters() {
    try {
        const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
        if (!sheet) {
            Logger.log("Sheet not found: " + SHEET_NAME);
            return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Sheet not found' }))
                .setMimeType(ContentService.MimeType.JSON);
        }
        const data = sheet.getDataRange().getValues();
        if (data.length <= 1) { // มีแค่หัวข้อหรือว่างเปล่า
            return ContentService.createTextOutput(JSON.stringify([]))
                .setMimeType(ContentService.MimeType.JSON);
        }
        const headers = data.shift(); // ลบแถวหัวข้อออก

        let newsletters = data.map(row => {
            const obj = {};
            headers.forEach((header, i) => {
                if (header === 'Date' && row[i] instanceof Date) {
                    obj[header] = Utilities.formatDate(row[i], "Asia/Bangkok", "yyyy-MM-dd");
                } else {
                    obj[header] = row[i];
                }
            });

            // แตกค่า ImageUrl / DriveFileId ที่อาจมีหลายค่า (หลายหน้า) ออกเป็น array
            // พร้อมคงความเข้ากันได้กับข้อมูลเก่าที่มีไฟล์เดียว
            obj.ImageUrls = parseMultiValue(obj.ImageUrl);
            obj.DriveFileIds = parseMultiValue(obj.DriveFileId);
            obj.PageCount = obj.ImageUrls.length;
            obj.ImageUrl = obj.ImageUrls[0] || PLACEHOLDER_IMAGE_URL;
            obj.DriveFileId = obj.DriveFileIds[0] || '';

            return obj;
        });

        // เรียงตามวันที่ (ล่าสุดขึ้นก่อน) และตามเลขที่ฉบับ (มากไปน้อย)
        newsletters.sort((a, b) => {
            const dateA = new Date(a.Date);
            const dateB = new Date(b.Date);

            // เรียงตามวันที่จากใหม่ไปเก่า
            if (dateB.getTime() !== dateA.getTime()) {
                return dateB.getTime() - dateA.getTime();
            }

            // ถ้าวันที่เดียวกัน ให้เรียงตามเลขที่ฉบับ
            const issueA = parseInt((a.Name || '').match(/ฉบับที่ (\d+)/)?.[1] || 0);
            const issueB = parseInt((b.Name || '').match(/ฉบับที่ (\d+)/)?.[1] || 0);
            return issueB - issueA;
        });

        return ContentService.createTextOutput(JSON.stringify(newsletters))
            .setMimeType(ContentService.MimeType.JSON);
    } catch (error) {
        Logger.log("Error in getNewsletters: " + error.message);
        return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Failed to fetch newsletters: ' + error.message }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

/**
 * ดึงข้อมูลจดหมายข่าว 6 ฉบับล่าสุดจาก Google Sheet
 * @returns {GoogleAppsScript.Content.TextOutput} ข้อมูลจดหมายข่าวล่าสุดในรูปแบบ JSON
 */
function getLatestNewsletters() {
    try {
        const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
        if (!sheet) {
            Logger.log("Sheet not found for latest newsletters: " + SHEET_NAME);
            return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Sheet not found' }))
                .setMimeType(ContentService.MimeType.JSON);
        }
        const data = sheet.getDataRange().getValues();
        data.shift(); // ลบแถวหัวข้อออก

        if (data.length === 0) {
            return ContentService.createTextOutput(JSON.stringify([]))
                .setMimeType(ContentService.MimeType.JSON);
        }

        const latestNewsletters = data.map(row => {
            const imageUrls = parseMultiValue(row[4]);
            const driveFileIds = parseMultiValue(row[5]);
            return {
                ID: row[0],
                Name: row[1],
                Title: row[2],
                Date: (row[3] instanceof Date) ? Utilities.formatDate(row[3], "Asia/Bangkok", "yyyy-MM-dd") : row[3],
                ImageUrl: imageUrls[0] || PLACEHOLDER_IMAGE_URL, // URL สำหรับการแสดงผล (หน้าแรก)
                DriveFileId: driveFileIds[0] || '', // File ID สำหรับ getImage proxy (หน้าแรก)
                ImageUrls: imageUrls,       // URL ทุกหน้า
                DriveFileIds: driveFileIds, // File ID ทุกหน้า
                PageCount: imageUrls.length
            };
        }).sort((a, b) => {
            const dateA = new Date(a.Date);
            const dateB = new Date(b.Date);

            if (dateB.getTime() !== dateA.getTime()) {
                return dateB.getTime() - dateA.getTime();
            }

            const issueA = parseInt((a.Name || '').match(/ฉบับที่ (\d+)/)?.[1] || 0);
            const issueB = parseInt((b.Name || '').match(/ฉบับที่ (\d+)/)?.[1] || 0);
            return issueB - issueA;
        }).slice(0, 6); // เอามา 6 ล่าสุด

        return ContentService.createTextOutput(JSON.stringify(latestNewsletters))
            .setMimeType(ContentService.MimeType.JSON);
    } catch (error) {
        Logger.log("Error in getLatestNewsletters: " + error.message);
        return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Failed to fetch latest newsletters: ' + error.message }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

/**
 * เพิ่มจดหมายข่าวใหม่ลงใน Google Sheet และอัปโหลดไฟล์ (รองรับหลายไฟล์/หลายหน้า และ PDF) ไปยัง Google Drive
 * @param {GoogleAppsScript.Events.DoPost} e - อ็อบเจกต์เหตุการณ์ doPost ที่มีพารามิเตอร์และข้อมูลไฟล์
 * @returns {GoogleAppsScript.Content.TextOutput} สถานะการดำเนินการในรูปแบบ JSON
 */
function addNewsletter(e) {
    try {
        const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
        if (!sheet) {
            Logger.log("Sheet not found for addNewsletter: " + SHEET_NAME);
            return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Sheet not found' }))
                .setMimeType(ContentService.MimeType.JSON);
        }

        const idRange = sheet.getRange("A:A"); // สมมติว่า ID อยู่ในคอลัมน์ A
        const idValues = idRange.getValues();
        let maxId = 0;
        for (let i = 0; i < idValues.length; i++) {
            const currentId = parseInt(idValues[i][0]);
            if (!isNaN(currentId)) {
                if (currentId > maxId) {
                    maxId = currentId;
                }
            }
        }
        const newId = maxId + 1;
        Logger.log("Generated new ID: " + newId);

        const name = e.parameter.newsletterName || ''; // ชื่อจดหมายข่าวเต็มรูปแบบจาก frontend
        const title = e.parameter.newsletterTitle || ''; // หัวข้อข่าว
        const date = e.parameter.newsletterDate || Utilities.formatDate(new Date(), "Asia/Bangkok", "yyyy-MM-dd");

        const baseFileName = buildBaseFileName(name);
        const { imageUrls, driveFileIds } = uploadFilesFromRequest(e, baseFileName);

        const finalImageUrl = imageUrls.length > 0 ? joinMultiValue(imageUrls) : PLACEHOLDER_IMAGE_URL;
        const finalDriveFileId = joinMultiValue(driveFileIds);

        sheet.appendRow([newId, name, title, date, finalImageUrl, finalDriveFileId]);
        Logger.log("Newsletter added to sheet: " + newId + ", " + name + " (" + imageUrls.length + " หน้า)");

        return ContentService.createTextOutput(JSON.stringify({ status: 'success', message: 'บันทึกจดหมายข่าวเรียบร้อยแล้ว', newId: newId, pageCount: imageUrls.length }))
            .setMimeType(ContentService.MimeType.JSON);
    } catch (error) {
        Logger.log("Error in addNewsletter: " + error.message);
        return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'ไม่สามารถเพิ่มจดหมายข่าวได้: ' + error.message }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

/**
 * แก้ไขจดหมายข่าวที่มีอยู่แล้วใน Google Sheet และอัปเดตไฟล์ (รองรับหลายไฟล์/หลายหน้า และ PDF) ใน Google Drive หากมีการอัปโหลดไฟล์ใหม่
 * @param {GoogleAppsScript.Events.DoPost} e - อ็อบเจกต์เหตุการณ์ doPost ที่มีพารามิเตอร์และข้อมูลไฟล์
 * @returns {GoogleAppsScript.Content.TextOutput} สถานะการดำเนินการในรูปแบบ JSON
 */
function editNewsletter(e) {
    try {
        const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
        if (!sheet) {
            Logger.log("Sheet not found for editNewsletter: " + SHEET_NAME);
            return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Sheet not found' }))
                .setMimeType(ContentService.MimeType.JSON);
        }

        const idToEdit = parseInt(e.parameter.newsletterId);
        const name = e.parameter.newsletterName || '';
        const title = e.parameter.newsletterTitle || '';
        const date = e.parameter.newsletterDate || null;

        const data = sheet.getDataRange().getValues();
        const headers = data[0];
        const idColumnIndex = headers.indexOf('ID');
        const nameColumnIndex = headers.indexOf('Name');
        const titleColumnIndex = headers.indexOf('Title');
        const imageUrlColumnIndex = headers.indexOf('ImageUrl');
        const driveFileIdColumnIndex = headers.indexOf('DriveFileId');
        const dateColumnIndex = headers.indexOf('Date');

        if (idColumnIndex === -1 || nameColumnIndex === -1 || titleColumnIndex === -1 || imageUrlColumnIndex === -1 || driveFileIdColumnIndex === -1) {
            Logger.log("Missing one or more required headers in sheet.");
            return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Missing required headers in Google Sheet (e.g., ID, Name, Title, ImageUrl, DriveFileId)' }))
                .setMimeType(ContentService.MimeType.JSON);
        }

        let found = false;
        for (let i = 1; i < data.length; i++) {
            if (data[i][idColumnIndex] === idToEdit) {
                const rowToUpdate = i + 1;

                sheet.getRange(rowToUpdate, nameColumnIndex + 1).setValue(name);
                sheet.getRange(rowToUpdate, titleColumnIndex + 1).setValue(title);
                if (dateColumnIndex !== -1 && date) {
                    sheet.getRange(rowToUpdate, dateColumnIndex + 1).setValue(date);
                }
                Logger.log("Newsletter " + idToEdit + " updated in sheet (name/title).");

                const existingFileIds = parseMultiValue(data[i][driveFileIdColumnIndex]);
                const baseFileName = buildBaseFileName(name);

                if (e.parameters.files && e.parameters.files.length > 0) {
                    // มีการอัปโหลดไฟล์ใหม่ (หนึ่งไฟล์ขึ้นไป) -> ลบไฟล์ชุดเดิมทั้งหมดแล้วอัปโหลดชุดใหม่แทน
                    trashFiles(existingFileIds);

                    const { imageUrls, driveFileIds } = uploadFilesFromRequest(e, baseFileName);

                    const finalImageUrl = imageUrls.length > 0 ? joinMultiValue(imageUrls) : PLACEHOLDER_IMAGE_URL;
                    const finalDriveFileId = joinMultiValue(driveFileIds);

                    sheet.getRange(rowToUpdate, imageUrlColumnIndex + 1).setValue(finalImageUrl);
                    sheet.getRange(rowToUpdate, driveFileIdColumnIndex + 1).setValue(finalDriveFileId);
                    Logger.log("อัปเดตไฟล์ใหม่สำหรับจดหมายข่าว " + idToEdit + " (" + imageUrls.length + " หน้า)");
                } else if (existingFileIds.length > 0) {
                    // ไม่มีการอัปโหลดไฟล์ใหม่ -> ลองเปลี่ยนชื่อไฟล์เดิมใน Drive ให้ตรงกับชื่อฉบับล่าสุด
                    existingFileIds.forEach((fileId, idx) => {
                        try {
                            const existingDriveFile = DriveApp.getFileById(fileId);
                            const currentDriveFileName = existingDriveFile.getName();
                            const currentFileExtension = currentDriveFileName.includes('.') ? currentDriveFileName.split('.').pop() : '';
                            const pageSuffix = existingFileIds.length > 1 ? ` - หน้า ${idx + 1}` : '';
                            const expectedFileName = `${baseFileName}${pageSuffix}.${currentFileExtension}`;

                            if (currentDriveFileName !== expectedFileName) {
                                existingDriveFile.setName(expectedFileName);
                                Logger.log("Renamed Drive file " + fileId + " to " + expectedFileName);
                            }
                        } catch (err) {
                            Logger.log("Error renaming existing Drive file " + fileId + ": " + err.message);
                        }
                    });
                }

                found = true;
                break;
            }
        }

        if (found) {
            return ContentService.createTextOutput(JSON.stringify({ status: 'success', message: 'บันทึกการแก้ไขจดหมายข่าวเรียบร้อยแล้ว' }))
                .setMimeType(ContentService.MimeType.JSON);
        } else {
            return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'ไม่พบจดหมายข่าวที่ต้องการแก้ไข' }))
                .setMimeType(ContentService.MimeType.JSON);
        }
    } catch (error) {
        Logger.log("Error in editNewsletter: " + error.message);
        return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'ไม่สามารถแก้ไขจดหมายข่าวได้: ' + error.message }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

/**
 * ลบจดหมายข่าวจาก Google Sheet และไฟล์ทั้งหมดที่เกี่ยวข้อง (ทุกหน้า) จาก Google Drive
 * @param {GoogleAppsScript.Events.DoPost} e - อ็อบเจกต์เหตุการณ์ doPost ที่มี newsletterId
 * @returns {GoogleAppsScript.Content.TextOutput} สถานะการดำเนินการในรูปแบบ JSON
 */
function deleteNewsletter(e) {
    try {
        const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
        if (!sheet) {
            Logger.log("Sheet not found for deleteNewsletter: " + SHEET_NAME);
            return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Sheet not found' }))
                .setMimeType(ContentService.MimeType.JSON);
        }

        const idToDelete = parseInt(e.parameter.newsletterId);
        const data = sheet.getDataRange().getValues();
        const headers = data[0];
        const idColumnIndex = headers.indexOf('ID');
        const driveFileIdColumnIndex = headers.indexOf('DriveFileId');

        if (idColumnIndex === -1 || driveFileIdColumnIndex === -1) {
             Logger.log("Missing ID or DriveFileId header for deletion.");
             return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Missing required headers in Google Sheet (e.g., ID, DriveFileId)' }))
                 .setMimeType(ContentService.MimeType.JSON);
        }

        let found = false;
        for (let i = 1; i < data.length; i++) {
            if (data[i][idColumnIndex] === idToDelete) {
                const fileIds = parseMultiValue(data[i][driveFileIdColumnIndex]);
                trashFiles(fileIds); // ลบไฟล์ทุกหน้าที่เกี่ยวข้อง
                sheet.deleteRow(i + 1); // ลบแถวออกจากชีต (+1 เพราะ row index เริ่มจาก 1 แต่ array index เริ่มจาก 0)
                found = true;
                Logger.log("Newsletter " + idToDelete + " deleted from sheet.");
                break;
            }
        }

        if (found) {
            return ContentService.createTextOutput(JSON.stringify({ status: 'success', message: 'ลบจดหมายข่าวเรียบร้อยแล้ว' }))
                .setMimeType(ContentService.MimeType.JSON);
        } else {
            return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'ไม่พบจดหมายข่าวที่ต้องการลบ' }))
                .setMimeType(ContentService.MimeType.JSON);
        }
    } catch (error) {
        Logger.log("Error in deleteNewsletter: " + error.message);
        return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'ไม่สามารถลบจดหมายข่าวได้: ' + error.message }))
            .setMimeType(ContentService.MimeType.JSON);
    }
}

/**
 * ฟังก์ชันสำหรับเสิร์ฟไฟล์ HTML
 * @param {string} filename - ชื่อไฟล์ HTML
 * @returns {string} เนื้อหาของไฟล์ HTML
 */
function include(filename) {
    return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * ฟังก์ชันสำหรับดึงไฟล์รูปภาพ/PDF จาก Google Drive และส่งกลับเป็น Blob
 * ใช้เป็น Image/File Proxy เพื่อให้สามารถแสดงรูปภาพจาก Drive ใน tag <img> ได้
 * @param {GoogleAppsScript.Events.DoGet} e - อ็อบเจกต์เหตุการณ์ doGet ที่มี fileId
 * @returns {GoogleAppsScript.Content.BlobOutput} ไฟล์ในรูปแบบ Blob พร้อม MIME type ที่ถูกต้อง
 */
function getImage(e) {
    try {
        const fileId = e.parameter.fileId;
        if (!fileId) {
            Logger.log("getImage: File ID missing.");
            return ContentService.createTextOutput("File ID missing.").setMimeType(ContentService.MimeType.TEXT);
        }
        const file = DriveApp.getFileById(fileId);
        const bytes = file.getBlob().getBytes();
        const mimeType = file.getMimeType();
        
        return ContentService.createTextOutput(bytes).setMimeType(mimeType);
    } catch (error) {
        Logger.log("Error in getImage: " + error.message + " for file ID: " + e.parameter.fileId);
        return ContentService.createTextOutput("Error retrieving image: " + error.message).setMimeType(ContentService.MimeType.TEXT);
    }
}

function sortSheetByDate() {
  const sheetName = 'Newsletters'; // ชื่อชีต
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);

  const range = sheet.getDataRange();
  const values = range.getValues();

  const header = values[0]; // แถวหัวตาราง
  const data = values.slice(1); // ข้อมูลด้านล่าง

  // เรียงจากใหม่ไปเก่า (คอลัมน์ที่ 4 = D)
  data.sort((a, b) => {
    const dateA = new Date(a[3]); // index เริ่มที่ 0
    const dateB = new Date(b[3]);
    return dateB - dateA; // ใหม่ → เก่า
  });

  // เขียนกลับลงชีต
  sheet.getRange(2, 1, data.length, data[0].length).setValues(data);
}
