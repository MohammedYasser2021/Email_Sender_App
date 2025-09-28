const express = require('express');
const cors = require('cors');
const multer = require('multer');
const nodemailer = require('nodemailer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const fileUpload = require('express-fileupload');

const app = express();
const PORT = 3001;

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(fileUpload({
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max file size
  useTempFiles: true,
  tempFileDir: '/tmp/'
}));

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
const tempDir = path.join(__dirname, 'temp');

[uploadsDir, tempDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({ 
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB
  },
  fileFilter: (req, file, cb) => {
    // Allow all file types
    cb(null, true);
  }
});

// Email configuration - يجب تعديل هذه البيانات بحساب Gmail الخاص بك
const emailConfig = {
  service: 'gmail',
  auth: {
    user: 'mohammedyasseryas123@gmail.com', // ضع إيميلك هنا
    pass: 'ckbe msfm nlap yjln' // ضع كلمة مرور التطبيق هنا
  },
  pool: true,
  maxConnections: 5,
  maxMessages: 100,
  rateDelta: 1000,
  rateLimit: 5
};

// Create nodemailer transporter with connection pooling
const createTransporter = () => {
  return nodemailer.createTransport(emailConfig);
};

// Global transporter instance
let transporter = createTransporter();

// Test email configuration
app.get('/api/test-email', async (req, res) => {
  try {
    await transporter.verify();
    res.json({ success: true, message: 'إعدادات الإيميل جاهزة' });
  } catch (error) {
    console.error('Email configuration error:', error);
    res.json({ success: false, error: 'فشل في إعداد الإيميل: ' + error.message });
  }
});

// Enhanced Excel parser function
const parseExcelFile = (filePath) => {
  try {
    const workbook = XLSX.readFile(filePath);
    const emails = [];
    
    // Process all sheets
    workbook.SheetNames.forEach(sheetName => {
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      if (data.length === 0) return;
      
      // Find email columns by checking headers and content
      const headers = data[0] || [];
      const emailColumnIndices = [];
      
      // Check headers for email-related terms
      headers.forEach((header, index) => {
        if (header && typeof header === 'string') {
          const headerLower = header.toLowerCase().trim();
          const emailKeywords = [
            'email', 'e-mail', 'mail', 'البريد', 'الايميل', 'ايميل', 
            'الإيميل', 'البريد الالكتروني', 'البريد الإلكتروني'
          ];
          
          if (emailKeywords.some(keyword => headerLower.includes(keyword.toLowerCase()))) {
            emailColumnIndices.push(index);
          }
        }
      });
      
      // If no email headers found, check all columns for email patterns
      if (emailColumnIndices.length === 0) {
        for (let colIndex = 0; colIndex < headers.length; colIndex++) {
          // Check first few rows for email patterns in this column
          for (let rowIndex = 1; rowIndex < Math.min(data.length, 10); rowIndex++) {
            const cellValue = data[rowIndex]?.[colIndex];
            if (cellValue && typeof cellValue === 'string') {
              const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
              if (emailRegex.test(cellValue.trim())) {
                if (!emailColumnIndices.includes(colIndex)) {
                  emailColumnIndices.push(colIndex);
                }
                break;
              }
            }
          }
        }
      }
      
      // Extract emails from identified columns
      data.slice(1).forEach(row => {
        emailColumnIndices.forEach(colIndex => {
          const cellValue = row[colIndex];
          if (cellValue && typeof cellValue === 'string') {
            const email = cellValue.toString().trim();
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            
            if (emailRegex.test(email) && !emails.includes(email)) {
              emails.push(email);
            }
          }
        });
      });
    });
    
    return { success: true, emails, count: emails.length };
  } catch (error) {
    console.error('Excel parsing error:', error);
    return { success: false, error: 'فشل في قراءة ملف Excel: ' + error.message };
  }
};

// Upload and parse Excel file
app.post('/api/upload-excel', (req, res) => {
  try {
    if (!req.files || !req.files.excel) {
      return res.json({ success: false, error: 'لم يتم العثور على ملف' });
    }

    const excelFile = req.files.excel;
    
    // Validate file type
    const allowedExtensions = ['.xlsx', '.xls'];
    const fileExtension = path.extname(excelFile.name).toLowerCase();
    
    if (!allowedExtensions.includes(fileExtension)) {
      return res.json({ success: false, error: 'يجب أن يكون الملف من نوع Excel (.xlsx أو .xls)' });
    }

    const fileName = `excel_${Date.now()}_${Math.random().toString(36).substr(2, 9)}${fileExtension}`;
    const filePath = path.join(tempDir, fileName);
    
    // Save the uploaded file
    excelFile.mv(filePath, (err) => {
      if (err) {
        console.error('File upload error:', err);
        return res.json({ success: false, error: 'فشل في رفع الملف: ' + err.message });
      }

      // Parse the Excel file
      const result = parseExcelFile(filePath);
      
      // Delete the temporary file
      try {
        fs.unlinkSync(filePath);
      } catch (deleteError) {
        console.warn('Could not delete temporary file:', deleteError);
      }

      if (result.success) {
        if (result.emails.length === 0) {
          return res.json({ success: false, error: 'لم يتم العثور على إيميلات صالحة في الملف' });
        }
        res.json(result);
      } else {
        res.json(result);
      }
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.json({ success: false, error: 'خطأ في معالجة الملف: ' + error.message });
  }
});

// Enhanced email sending function
const sendBulkEmails = async (emailList, subject, content, attachments = []) => {
  const results = {
    successful: 0,
    failed: 0,
    errors: []
  };

  // Process emails in batches to avoid overwhelming the SMTP server
  const batchSize = 10;
  const delay = 1000; // 1 second delay between batches

  for (let i = 0; i < emailList.length; i += batchSize) {
    const batch = emailList.slice(i, i + batchSize);
    const batchPromises = batch.map(async (email, index) => {
      try {
        const mailOptions = {
          from: {
            name: 'نظام إرسال الرسائل',
            address: emailConfig.auth.user
          },
          to: email,
          subject: subject || 'رسالة بدون عنوان',
          text: content || 'رسالة بدون محتوى',
          html: content ? `
            <div style="
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              direction: rtl;
            ">
              <div style="
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 20px;
                border-radius: 10px 10px 0 0;
                text-align: center;
              ">
                <h2 style="margin: 0; font-size: 24px;">${subject || 'رسالة جديدة'}</h2>
              </div>
              <div style="
                background: white;
                padding: 30px;
                border-radius: 0 0 10px 10px;
                box-shadow: 0 2px 10px rgba(0,0,0,0.1);
              ">
                <div style="font-size: 16px; line-height: 1.8;">
                  ${content ? content.replace(/\n/g, '<br>') : 'رسالة بدون محتوى'}
                </div>
                <hr style="margin: 30px 0; border: none; height: 1px; background: #eee;">
                <p style="
                  text-align: center;
                  color: #666;
                  font-size: 12px;
                  margin: 0;
                ">
                  تم إرسال هذه الرسالة من نظام إرسال الرسائل الآلي
                </p>
              </div>
            </div>
          ` : '<p>رسالة بدون محتوى</p>',
          attachments: attachments
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`Email sent to ${email}:`, info.messageId);
        results.successful++;
        
        return { email, success: true, messageId: info.messageId };
      } catch (error) {
        console.error(`Failed to send email to ${email}:`, error.message);
        results.failed++;
        results.errors.push({ email, error: error.message });
        
        return { email, success: false, error: error.message };
      }
    });

    // Wait for current batch to complete
    await Promise.all(batchPromises);
    
    // Add delay between batches (except for the last batch)
    if (i + batchSize < emailList.length) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  return results;
};

// Send emails to multiple recipients
app.post('/api/send-emails', async (req, res) => {
  try {
    const { subject, content, emails } = req.body;
    let emailList;
    
    try {
      emailList = JSON.parse(emails);
    } catch (parseError) {
      return res.json({ success: false, error: 'خطأ في تحليل قائمة الإيميلات' });
    }
    
    if (!emailList || !Array.isArray(emailList) || emailList.length === 0) {
      return res.json({ success: false, error: 'قائمة الإيميلات فارغة أو غير صالحة' });
    }

    // Validate email addresses
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const validEmails = emailList.filter(email => 
      typeof email === 'string' && emailRegex.test(email.trim())
    );
    
    if (validEmails.length === 0) {
      return res.json({ success: false, error: 'لا توجد إيميلات صالحة في القائمة' });
    }

    console.log(`Preparing to send ${validEmails.length} emails...`);
    
    // Handle attachments
    const attachments = [];
    if (req.files) {
      const attachmentPromises = Object.keys(req.files)
        .filter(key => key.startsWith('attachment'))
        .map(async (key) => {
          const file = req.files[key];
          const fileName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}_${file.name}`;
          const filePath = path.join(uploadsDir, fileName);
          
          try {
            await new Promise((resolve, reject) => {
              file.mv(filePath, (err) => {
                if (err) reject(err);
                else resolve();
              });
            });

            return {
              filename: file.name,
              path: filePath,
              contentType: file.mimetype
            };
          } catch (error) {
            console.error('Attachment processing error:', error);
            return null;
          }
        });

      const processedAttachments = await Promise.all(attachmentPromises);
      attachments.push(...processedAttachments.filter(Boolean));
    }

    console.log(`Processing ${attachments.length} attachments...`);

    // Send emails
    const results = await sendBulkEmails(validEmails, subject, content, attachments);
    
    // Clean up attachment files
    attachments.forEach(attachment => {
      try {
        if (fs.existsSync(attachment.path)) {
          fs.unlinkSync(attachment.path);
        }
      } catch (cleanupError) {
        console.warn('Could not delete attachment file:', cleanupError);
      }
    });

    console.log('Email sending completed:', results);

    if (results.successful > 0) {
      res.json({ 
        success: true, 
        message: `تم إرسال ${results.successful} رسالة بنجاح` + 
                (results.failed > 0 ? ` و فشل ${results.failed}` : ''),
        sent: results.successful,
        failed: results.failed,
        total: validEmails.length
      });
    } else {
      res.json({ 
        success: false, 
        error: 'فشل في إرسال جميع الرسائل',
        details: results.errors
      });
    }

  } catch (error) {
    console.error('Send emails error:', error);
    res.json({ success: false, error: 'خطأ في إرسال الرسائل: ' + error.message });
  }
});

// Send single email (for testing)
app.post('/api/send-single-email', async (req, res) => {
  try {
    const { to, subject, content } = req.body;
    
    if (!to || !subject) {
      return res.json({ success: false, error: 'البيانات المطلوبة مفقودة' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to)) {
      return res.json({ success: false, error: 'عنوان الإيميل غير صالح' });
    }
    
    const mailOptions = {
      from: {
        name: 'نظام إرسال الرسائل',
        address: emailConfig.auth.user
      },
      to: to,
      subject: subject,
      text: content || 'رسالة تجريبية',
      html: `
        <div style="
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          line-height: 1.6;
          color: #333;
          max-width: 600px;
          margin: 0 auto;
          padding: 20px;
          direction: rtl;
        ">
          <div style="
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 20px;
            border-radius: 10px 10px 0 0;
            text-align: center;
          ">
            <h2 style="margin: 0; font-size: 24px;">${subject}</h2>
          </div>
          <div style="
            background: white;
            padding: 30px;
            border-radius: 0 0 10px 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          ">
            <div style="font-size: 16px; line-height: 1.8;">
              ${content ? content.replace(/\n/g, '<br>') : 'رسالة تجريبية'}
            </div>
            <hr style="margin: 30px 0; border: none; height: 1px; background: #eee;">
            <p style="
              text-align: center;
              color: #666;
              font-size: 12px;
              margin: 0;
            ">
              تم إرسال هذه الرسالة من نظام إرسال الرسائل الآلي
            </p>
          </div>
        </div>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Single email sent:', info.messageId);
    res.json({ success: true, message: 'تم إرسال الرسالة بنجاح', messageId: info.messageId });

  } catch (error) {
    console.error('Send single email error:', error);
    res.json({ success: false, error: 'فشل في إرسال الرسالة: ' + error.message });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    success: true, 
    message: 'الخادم يعمل بشكل طبيعي',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Get server status
app.get('/api/status', (req, res) => {
  res.json({
    success: true,
    server: 'Advanced Email Sender API',
    version: '2.0.0',
    status: 'running',
    uptime: Math.floor(process.uptime()),
    memory: {
      used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + ' MB',
      total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024) + ' MB'
    },
    timestamp: new Date().toISOString(),
    features: [
      'Bulk Email Sending',
      'Excel Import/Export', 
      'Multiple Attachments',
      'Email Groups Management',
      'Connection Pooling',
      'Batch Processing'
    ]
  });
});

// Clean up old files periodically
const cleanupOldFiles = () => {
  const directories = [uploadsDir, tempDir];
  const maxAge = 24 * 60 * 60 * 1000; // 24 hours
  
  directories.forEach(dir => {
    try {
      if (!fs.existsSync(dir)) return;
      
      const files = fs.readdirSync(dir);
      files.forEach(file => {
        const filePath = path.join(dir, file);
        const stats = fs.statSync(filePath);
        
        if (Date.now() - stats.mtime.getTime() > maxAge) {
          fs.unlinkSync(filePath);
          console.log(`Cleaned up old file: ${file}`);
        }
      });
    } catch (error) {
      console.warn(`Cleanup error in ${dir}:`, error);
    }
  });
};

// Run cleanup every hour
setInterval(cleanupOldFiles, 60 * 60 * 1000);

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Server error:', error);
  res.status(500).json({
    success: false,
    error: 'خطأ في الخادم',
    message: process.env.NODE_ENV === 'development' ? error.message : 'خطأ داخلي'
  });
});

// Handle 404 errors
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'المسار غير موجود',
    path: req.originalUrl
  });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`🚀 Advanced Email Sender Server running on http://localhost:${PORT}`);
  console.log(`📧 Ready to send emails with enhanced features!`);
  console.log(`📁 Upload directories:`);
  console.log(`   - Uploads: ${uploadsDir}`);
  console.log(`   - Temp: ${tempDir}`);
  console.log(`📊 Features:`);
  console.log(`   - ✅ Bulk email sending with batching`);
  console.log(`   - ✅ Advanced Excel parsing`);
  console.log(`   - ✅ Multiple attachments support`);
  console.log(`   - ✅ Connection pooling`);
  console.log(`   - ✅ Automatic file cleanup`);
  
  // Test email configuration on startup
  transporter.verify()
    .then(() => {
      console.log('✅ Email server is ready to send emails');
      console.log(`📤 Configured sender: ${emailConfig.auth.user}`);
    })
    .catch((error) => {
      console.log('⚠️  Email configuration needs setup:', error.message);
      console.log('📝 Please update emailConfig in server.js with your email credentials');
    });
});

// Graceful shutdown
const gracefulShutdown = (signal) => {
  console.log(`\n🛑 ${signal} received. Shutting down Advanced Email Sender Server...`);
  
  server.close(() => {
    console.log('✅ HTTP server closed.');
    
    // Close email transporter
    if (transporter) {
      transporter.close();
      console.log('✅ Email transporter closed.');
    }
    
    // Final cleanup
    cleanupOldFiles();
    console.log('✅ File cleanup completed.');
    
    console.log('👋 Server shutdown complete.');
    process.exit(0);
  });
  
  // Force close after 10 seconds
  setTimeout(() => {
    console.log('❌ Forcing server shutdown...');
    process.exit(1);
  }, 10000);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('💥 Uncaught Exception:', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 Unhandled Promise Rejection:', reason);
gracefulShutdown('UNHANDLED_REJECTION'); }); 
module.exports = app;