import React, { useState, useRef, useEffect } from 'react';
import { Mail, Upload, Users, Send, Plus, Trash2, FileText, Image, Video, Paperclip, Download, CreditCard as Edit, Power, Search, X } from 'lucide-react';
import Select from 'react-select';
import  "./App.css"

// Custom styles for react-select - simple and clean
const selectStyles = {
  control: (base: any) => ({
    ...base,
    minHeight: '40px',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    boxShadow: 'none',
    '&:hover': {
      borderColor: '#6b7280'
    }
  }),
  multiValue: (base: any) => ({
    ...base,
    backgroundColor: '#f3f4f6',
    borderRadius: '4px'
  }),
  multiValueLabel: (base: any) => ({
    ...base,
    color: '#374151',
    fontSize: '14px'
  }),
  multiValueRemove: (base: any) => ({
    ...base,
    color: '#6b7280',
    '&:hover': {
      backgroundColor: '#e5e7eb',
      color: '#374151'
    }
  })
};

function App() {
  // Core states
  const [emails, setEmails] = useState<string[]>([]);
  const [groups, setGroups] = useState<Array<{id: string, name: string, emails: string[]}>>([]);
  const [activeTab, setActiveTab] = useState('emails');
  
  // Email management states
  const [currentEmail, setCurrentEmail] = useState('');
  
  // Group management states
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedEmailsForGroup, setSelectedEmailsForGroup] = useState<string[]>([]);
  const [editingGroup, setEditingGroup] = useState<{id: string, name: string, emails: string[]} | null>(null);
  
  // Send email states
  const [emailSubject, setEmailSubject] = useState('');
  const [emailContent, setEmailContent] = useState('');
  const [selectedEmailsForSend, setSelectedEmailsForSend] = useState<string[]>([]);
  const [selectedGroupsForSend, setSelectedGroupsForSend] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<File[]>([]);
  
  // UI states
  const [isLoading, setIsLoading] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [showGroupModal, setShowGroupModal] = useState(false);
  
  // Refs
  const excelInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const groupExcelInputRef = useRef<HTMLInputElement>(null);
  const sendExcelInputRef = useRef<HTMLInputElement>(null);

  // Load data from server on component mount
  useEffect(() => {
    loadDataFromServer();
  }, []);

  // Load data from server
  const loadDataFromServer = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/get-data');
      const result = await response.json();
      if (result.success) {
        setEmails(result.emails || []);
        setGroups(result.groups || []);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  // Save data to server
  const saveDataToServer = async (newEmails?: string[], newGroups?: any[]) => {
    try {
      const response = await fetch('http://localhost:3001/api/save-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emails: newEmails || emails,
          groups: newGroups || groups
        })
      });
      
      const result = await response.json();
      if (!result.success) {
        console.error('Error saving data:', result.error);
      }
    } catch (error) {
      console.error('Error saving data:', error);
    }
  };

  // Clear all data (end session)
  const clearAllData = async () => {
    if (confirm('هل أنت متأكد من مسح جميع البيانات وإنهاء الجلسة؟')) {
      try {
        await fetch('http://localhost:3001/api/clear-data', { method: 'POST' });
        setEmails([]);
        setGroups([]);
        setCurrentEmail('');
        setNewGroupName('');
        setSelectedEmailsForGroup([]);
        setEditingGroup(null);
        setEmailSubject('');
        setEmailContent('');
        setSelectedEmailsForSend([]);
        setSelectedGroupsForSend([]);
        setAttachments([]);
        showCustomAlert('تم مسح جميع البيانات وإنهاء الجلسة');
      } catch (error) {
        showCustomAlert('خطأ في مسح البيانات');
      }
    }
  };

  // Custom Alert function
  const showCustomAlert = (msg: string) => {
    setAlertMessage(msg);
    setShowAlert(true);
    setTimeout(() => setShowAlert(false), 3000);
  };

  // Add single email
  const addEmail = async () => {
    if (currentEmail && !emails.includes(currentEmail)) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (emailRegex.test(currentEmail)) {
        const newEmails = [...emails, currentEmail];
        setEmails(newEmails);
        await saveDataToServer(newEmails);
        setCurrentEmail('');
        showCustomAlert('تم إضافة الإيميل بنجاح');
      } else {
        showCustomAlert('يرجى إدخال إيميل صالح');
      }
    } else {
      showCustomAlert('الإيميل موجود بالفعل أو فارغ');
    }
  };

  // Remove email
  const removeEmail = async (emailToRemove: string) => {
    const newEmails = emails.filter(email => email !== emailToRemove);
    setEmails(newEmails);
    await saveDataToServer(newEmails);
    showCustomAlert('تم حذف الإيميل');
  };

  // Handle Excel file upload for emails
  const handleExcelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('excel', file);

    try {
      setIsLoading(true);
      const response = await fetch('http://localhost:3001/api/upload-excel', {
        method: 'POST',
        body: formData
      });
      
      const result = await response.json();
      if (result.success) {
        const newEmails = [...new Set([...emails, ...result.emails])];
        setEmails(newEmails);
        await saveDataToServer(newEmails);
        showCustomAlert(`تم استيراد ${result.emails.length} إيميل جديد`);
      } else {
        showCustomAlert('خطأ في استيراد الملف: ' + result.error);
      }
    } catch (error) {
      showCustomAlert('خطأ في رفع الملف');
    } finally {
      setIsLoading(false);
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  // Create new group
  const createGroup = async () => {
    if (newGroupName && selectedEmailsForGroup.length > 0) {
      const newGroup = {
        id: Date.now().toString(),
        name: newGroupName,
        emails: [...selectedEmailsForGroup]
      };
      const newGroups = [...groups, newGroup];
      setGroups(newGroups);
      await saveDataToServer(emails, newGroups);
      setNewGroupName('');
      setSelectedEmailsForGroup([]);
      showCustomAlert('تم إنشاء المجموعة بنجاح');
    } else {
      showCustomAlert('يرجى إدخال اسم المجموعة واختيار إيميلات');
    }
  };

  // Edit group
  const startEditGroup = (group: any) => {
    setEditingGroup(group);
    setNewGroupName(group.name);
    setSelectedEmailsForGroup(group.emails);
    setShowGroupModal(true);
  };

  // Save edited group
  const saveEditedGroup = async () => {
    if (editingGroup && newGroupName) {
      const newGroups = groups.map(g => 
        g.id === editingGroup.id 
          ? { ...g, name: newGroupName, emails: selectedEmailsForGroup }
          : g
      );
      setGroups(newGroups);
      await saveDataToServer(emails, newGroups);
      setEditingGroup(null);
      setNewGroupName('');
      setSelectedEmailsForGroup([]);
      setShowGroupModal(false);
      showCustomAlert('تم تحديث المجموعة بنجاح');
    }
  };

  // Delete group
  const deleteGroup = async (groupId: string) => {
    if (confirm('هل أنت متأكد من حذف هذه المجموعة؟')) {
      const newGroups = groups.filter(g => g.id !== groupId);
      setGroups(newGroups);
      await saveDataToServer(emails, newGroups);
      showCustomAlert('تم حذف المجموعة');
    }
  };

  // Export group to Excel
  const exportGroupToCSV = (group: any) => {
    const csvContent = "data:text/csv;charset=utf-8,الإيميلات\n" + group.emails.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${group.name}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showCustomAlert('تم تصدير المجموعة بنجاح');
  };

  // Handle Excel upload for groups
  const handleGroupExcelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('excel', file);

    try {
      setIsLoading(true);
      const response = await fetch('http://localhost:3001/api/upload-excel', {
        method: 'POST',
        body: formData
      });
      
      const result = await response.json();
      if (result.success) {
        const newEmails = result.emails.filter((email: string) => !selectedEmailsForGroup.includes(email));
        setSelectedEmailsForGroup([...selectedEmailsForGroup, ...newEmails]);
        showCustomAlert(`تم إضافة ${newEmails.length} إيميل للمجموعة`);
      } else {
        showCustomAlert('خطأ في استيراد الملف: ' + result.error);
      }
    } catch (error) {
      showCustomAlert('خطأ في رفع الملف');
    } finally {
      setIsLoading(false);
      if (groupExcelInputRef.current) groupExcelInputRef.current.value = '';
    }
  };

  // Handle Excel upload for sending
  const handleSendExcelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('excel', file);

    try {
      setIsLoading(true);
      const response = await fetch('http://localhost:3001/api/upload-excel', {
        method: 'POST',
        body: formData
      });
      
      const result = await response.json();
      if (result.success) {
        const newEmails = result.emails.filter((email: string) => !selectedEmailsForSend.includes(email));
        setSelectedEmailsForSend([...selectedEmailsForSend, ...newEmails]);
        showCustomAlert(`تم إضافة ${newEmails.length} إيميل للإرسال`);
      } else {
        showCustomAlert('خطأ في استيراد الملف: ' + result.error);
      }
    } catch (error) {
      showCustomAlert('خطأ في رفع الملف');
    } finally {
      setIsLoading(false);
      if (sendExcelInputRef.current) sendExcelInputRef.current.value = '';
    }
  };

  // Handle attachments
  const handleAttachments = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    setAttachments([...attachments, ...files]);
  };

  const removeAttachment = (index: number) => {
    setAttachments(attachments.filter((_, i) => i !== index));
  };

  // Get all selected emails for sending
  const getAllSelectedEmails = () => {
    const allEmails = new Set<string>();
    
    // Add directly selected emails
    selectedEmailsForSend.forEach(email => allEmails.add(email));
    
    // Add emails from selected groups
    selectedGroupsForSend.forEach(groupId => {
      const group = groups.find(g => g.id === groupId);
      if (group) {
        group.emails.forEach(email => allEmails.add(email));
      }
    });
    
    return Array.from(allEmails);
  };

  // Send emails
  const sendEmails = async () => {
    const recipientEmails = getAllSelectedEmails();
    
    if (recipientEmails.length === 0) {
      showCustomAlert('يرجى اختيار مستلمين للرسالة');
      return;
    }

    const formData = new FormData();
    formData.append('subject', emailSubject || 'رسالة بدون عنوان');
    formData.append('content', emailContent || 'رسالة بدون محتوى');
    formData.append('emails', JSON.stringify(recipientEmails));
    
    attachments.forEach((file, index) => {
      formData.append(`attachment${index}`, file);
    });

    try {
      setIsLoading(true);
      const response = await fetch('http://localhost:3001/api/send-emails', {
        method: 'POST',
        body: formData
      });
      
      const result = await response.json();
      if (result.success) {
        showCustomAlert(`تم إرسال ${recipientEmails.length} رسالة بنجاح`);
        setEmailSubject('');
        setEmailContent('');
        setAttachments([]);
        setSelectedEmailsForSend([]);
        setSelectedGroupsForSend([]);
      } else {
        showCustomAlert('خطأ في الإرسال: ' + result.error);
      }
    } catch (error) {
      showCustomAlert('خطأ في الإرسال');
    } finally {
      setIsLoading(false);
    }
  };

  const getFileIcon = (fileName: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif'].includes(extension || '')) return <Image className="w-4 h-4" />;
    if (['mp4', 'avi', 'mov'].includes(extension || '')) return <Video className="w-4 h-4" />;
    if (['pdf', 'doc', 'docx', 'txt'].includes(extension || '')) return <FileText className="w-4 h-4" />;
    return <Paperclip className="w-4 h-4" />;
  };

  // Convert emails to react-select options
  const emailOptions = emails.map(email => ({ value: email, label: email }));
  const groupOptions = groups.map(group => ({ 
    value: group.id, 
    label: `${group.name} (${group.emails.length} إيميل)` 
  }));

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      {/* Custom Alert */}
      {showAlert && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-gray-800 text-white px-4 py-2 rounded shadow-lg z-50">
          {alertMessage}
        </div>
      )}

      {/* Group Modal */}
      {showGroupModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-40">
          <div className="bg-white rounded shadow-lg p-6 max-w-lg w-full m-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-medium mb-4">
              {editingGroup ? `تعديل مجموعة: ${editingGroup.name}` : 'إنشاء مجموعة جديدة'}
            </h2>
            <div className="space-y-4">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-gray-500"
                placeholder="اسم المجموعة"
              />
              
              <div>
                <label className="block text-sm text-gray-700 mb-2">
                  اختر الإيميلات ({selectedEmailsForGroup.length} محدد)
                </label>
                <Select
                  isMulti
                  options={emailOptions}
                  value={emailOptions.filter(option => selectedEmailsForGroup.includes(option.value))}
                  onChange={(selected) => setSelectedEmailsForGroup(selected ? selected.map(s => s.value) : [])}
                  styles={selectStyles}
                  placeholder="ابحث واختر الإيميلات..."
                  noOptionsMessage={() => "لا توجد إيميلات"}
                />
              </div>

              <div>
                <label className="block text-sm text-gray-700 mb-2">أو استيراد من Excel</label>
                <input
                  type="file"
                  ref={groupExcelInputRef}
                  onChange={handleGroupExcelUpload}
                  accept=".xlsx,.xls"
                  className="hidden"
                />
                <button
                  onClick={() => groupExcelInputRef.current?.click()}
                  disabled={isLoading}
                  className="w-full border border-gray-300 px-3 py-2 rounded hover:bg-gray-50 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-400 border-b-transparent"></div>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      رفع Excel
                    </>
                  )}
                </button>
              </div>

              <div className="flex justify-end gap-2">
                <button 
                  onClick={() => {
                    setShowGroupModal(false);
                    setEditingGroup(null);
                    setNewGroupName('');
                    setSelectedEmailsForGroup([]);
                  }} 
                  className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
                >
                  إلغاء
                </button>
                <button 
                  onClick={editingGroup ? saveEditedGroup : createGroup} 
                  className="px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700"
                >
                  {editingGroup ? 'حفظ' : 'إنشاء'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="container mx-auto px-4 py-6 max-w-5xl">
        {/* Header */}
        <div className="bg-white rounded shadow p-6 mb-6">
          <div className="flex justify-between items-center">
            <div className="text-center flex-1">
              <div className="inline-flex items-center justify-center w-12 h-12 bg-gray-100 rounded mb-3">
                <Mail className="w-6 h-6 text-gray-600" />
              </div>
              <h1 className="text-2xl font-medium text-gray-900 mb-1">نظام إرسال الإيميلات</h1>
              <p className="text-gray-600">إدارة وإرسال الإيميلات</p>
            </div>
            <button
              onClick={clearAllData}
              className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded hover:bg-gray-50"
            >
              <Power className="w-4 h-4" />
              إنهاء الجلسة
            </button>
          </div>
          
          <div className="mt-4 flex justify-center gap-6 text-sm">
            <div className="text-center">
              <div className="text-lg font-medium">{emails.length}</div>
              <div className="text-gray-600">إيميل</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-medium">{groups.length}</div>
              <div className="text-gray-600">مجموعة</div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded shadow overflow-hidden">
          <div className="flex border-b">
            {[
              { id: 'emails', label: 'الإيميلات', icon: Mail },
              { id: 'groups', label: 'المجموعات', icon: Users },
              { id: 'send', label: 'الإرسال', icon: Send }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium ${
                  activeTab === tab.id
                    ? 'bg-gray-800 text-white'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-6">
            {/* Emails Management Tab */}
            {activeTab === 'emails' && (
              <div className="space-y-6">
                <h2 className="text-lg font-medium">إدارة الإيميلات</h2>
                
                <div className="grid md:grid-cols-2 gap-4">
                  {/* Manual Email Entry */}
                  <div className="border border-gray-200 rounded p-4">
                    <h3 className="text-sm font-medium mb-3">إضافة إيميل يدوياً</h3>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={currentEmail}
                        onChange={(e) => setCurrentEmail(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && addEmail()}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-gray-500"
                        placeholder="example@email.com"
                      />
                      <button
                        onClick={addEmail}
                        className="px-3 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 flex items-center gap-1"
                      >
                        <Plus className="w-4 h-4" />
                        إضافة
                      </button>
                    </div>
                  </div>

                  {/* Excel Import */}
                  <div className="border border-gray-200 rounded p-4">
                    <h3 className="text-sm font-medium mb-3">استيراد من Excel</h3>
                    <input
                      type="file"
                      ref={excelInputRef}
                      onChange={handleExcelUpload}
                      accept=".xlsx,.xls"
                      className="hidden"
                    />
                    <button
                      onClick={() => excelInputRef.current?.click()}
                      disabled={isLoading}
                      className="w-full border border-gray-300 px-3 py-2 rounded hover:bg-gray-50 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isLoading ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-400 border-b-transparent"></div>
                      ) : (
                        <>
                          <Upload className="w-4 h-4" />
                          رفع ملف Excel
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Email List */}
                <div className="border border-gray-200 rounded p-4">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="text-sm font-medium">قائمة الإيميلات ({emails.length})</h3>
                    {emails.length > 0 && (
                      <button
                        onClick={async () => {
                          if (confirm('هل تريد حذف جميع الإيميلات؟')) {
                            setEmails([]);
                            await saveDataToServer([]);
                            showCustomAlert('تم حذف جميع الإيميلات');
                          }
                        }}
                        className="text-gray-600 hover:text-gray-800 flex items-center gap-1 text-sm"
                      >
                        <Trash2 className="w-4 h-4" />
                        مسح الكل
                      </button>
                    )}
                  </div>
                  
                  <div className="max-h-80 overflow-y-auto">
                    {emails.length === 0 ? (
                      <p className="text-gray-500 text-center py-8">لا توجد إيميلات</p>
                    ) : (
                      <div className="space-y-2">
                        {emails.map((email, index) => (
                          <div key={index} className="flex justify-between items-center bg-gray-50 p-2 rounded text-sm">
                            <span>{email}</span>
                            <button
                              onClick={() => removeEmail(email)}
                              className="text-gray-600 hover:text-gray-800"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Groups Tab */}
            {activeTab === 'groups' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-medium">إدارة المجموعات</h2>
                  <button
                    onClick={() => setShowGroupModal(true)}
                    disabled={emails.length === 0}
                    className="px-3 py-2 bg-gray-800 text-white rounded hover:bg-gray-700 disabled:opacity-50 flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    مجموعة جديدة
                  </button>
                </div>

                {emails.length === 0 && (
                  <div className="border border-yellow-200 bg-yellow-50 rounded p-3">
                    <p className="text-yellow-800 text-sm">يجب إضافة إيميلات أولاً قبل إنشاء المجموعات</p>
                  </div>
                )}

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {groups.length === 0 ? (
                    <div className="col-span-full text-center py-12">
                      <Users className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                      <p className="text-gray-600">لا توجد مجموعات</p>
                    </div>
                  ) : (
                    groups.map((group) => (
                      <div key={group.id} className="border border-gray-200 rounded p-4">
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="font-medium">{group.name}</h3>
                          <div className="flex gap-1">
                            <button
                              onClick={() => startEditGroup(group)}
                              className="text-gray-600 hover:text-gray-800 p-1"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => exportGroupToCSV(group)}
                              className="text-gray-600 hover:text-gray-800 p-1"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => deleteGroup(group.id)}
                              className="text-gray-600 hover:text-gray-800 p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        
                        <p className="text-sm text-gray-600 mb-2">{group.emails.length} إيميل</p>
                        
                        <div className="max-h-24 overflow-y-auto text-xs text-gray-600 space-y-1">
                          {group.emails.slice(0, 3).map((email, i) => (
                            <div key={i} className="truncate">{email}</div>
                          ))}
                          {group.emails.length > 3 && (
                            <div className="text-gray-500">... و {group.emails.length - 3} آخرين</div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Send Tab */}
            {activeTab === 'send' && (
              <div className="space-y-6">
                <h2 className="text-lg font-medium">إرسال الرسائل</h2>

                {/* Recipients Selection */}
                <div className="border border-gray-200 rounded p-4">
                  <h3 className="text-sm font-medium mb-3">اختيار المستلمين</h3>
                  
                  <div className="grid md:grid-cols-3 gap-4">
                    {/* Direct Email Selection */}
                    <div>
                      <label className="block text-xs text-gray-700 mb-2">
                        اختيار إيميلات ({selectedEmailsForSend.length})
                      </label>
                      <Select
                        isMulti
                        options={emailOptions}
                        value={emailOptions.filter(option => selectedEmailsForSend.includes(option.value))}
                        onChange={(selected) => setSelectedEmailsForSend(selected ? selected.map(s => s.value) : [])}
                        styles={selectStyles}
                        placeholder="ابحث واختر..."
                        noOptionsMessage={() => "لا توجد إيميلات"}
                      />
                    </div>

                    {/* Groups Selection */}
                    <div>
                      <label className="block text-xs text-gray-700 mb-2">
                        اختيار مجموعات ({selectedGroupsForSend.length})
                      </label>
                      <Select
                        isMulti
                        options={groupOptions}
                        value={groupOptions.filter(option => selectedGroupsForSend.includes(option.value))}
                        onChange={(selected) => setSelectedGroupsForSend(selected ? selected.map(s => s.value) : [])}
                        styles={selectStyles}
                        placeholder="ابحث واختر..."
                        noOptionsMessage={() => "لا توجد مجموعات"}
                      />
                    </div>

                    {/* Excel Import for Sending */}
                    <div>
                      <label className="block text-xs text-gray-700 mb-2">استيراد من Excel</label>
                      <input
                        type="file"
                        ref={sendExcelInputRef}
                        onChange={handleSendExcelUpload}
                        accept=".xlsx,.xls"
                        className="hidden"
                      />
                      <button
                        onClick={() => sendExcelInputRef.current?.click()}
                        disabled={isLoading}
                        className="w-full border border-gray-300 px-3 py-2 rounded hover:bg-gray-50 disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                      >
                        {isLoading ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-400 border-b-transparent"></div>
                        ) : (
                          <>
                            <Upload className="w-4 h-4" />
                            Excel
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 p-3 bg-gray-50 rounded text-sm">
                    <span className="font-medium">إجمالي المستلمين: {getAllSelectedEmails().length} إيميل</span>
                  </div>
                </div>

                {/* Email Content */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">عنوان الرسالة (اختياري)</label>
                    <input
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-gray-500"
                      placeholder="عنوان الرسالة..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-2">محتوى الرسالة (اختياري)</label>
                    <textarea
                      value={emailContent}
                      onChange={(e) => setEmailContent(e.target.value)}
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-1 focus:ring-gray-500"
                      placeholder="محتوى الرسالة..."
                    />
                  </div>
                </div>

                {/* Attachments */}
                <div>
                  <label className="block text-sm font-medium mb-2">المرفقات</label>
                  <div className="border-2 border-dashed border-gray-300 rounded p-4">
                    <input
                      type="file"
                      multiple
                      ref={attachmentInputRef}
                      onChange={handleAttachments}
                      accept="*"
                      className="hidden"
                    />
                    <button
                      onClick={() => attachmentInputRef.current?.click()}
                      className="w-full flex items-center justify-center gap-2 text-gray-700 hover:text-gray-900"
                    >
                      <Upload className="w-5 h-5" />
                      اختر ملفات متعددة
                    </button>
                  </div>
                  
                  {attachments.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {attachments.map((file, index) => (
                        <div key={index} className="flex items-center justify-between bg-gray-50 p-2 rounded text-sm">
                          <div className="flex items-center gap-2">
                            {getFileIcon(file.name)}
                            <span>{file.name}</span>
                            <span className="text-gray-500">
                              ({(file.size / 1024 / 1024).toFixed(2)} MB)
                            </span>
                          </div>
                          <button
                            onClick={() => removeAttachment(index)}
                            className="text-gray-600 hover:text-gray-800"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Send Button */}
                <button
                  onClick={sendEmails}
                  disabled={isLoading || getAllSelectedEmails().length === 0}
                  className="w-full bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-white font-medium py-3 px-4 rounded flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-b-transparent"></div>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      إرسال الرسائل ({getAllSelectedEmails().length})
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;