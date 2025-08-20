// Placeholder for your Firebase configuration
// IMPORTANT: Replace with your actual Firebase project configuration.
// If you encounter 'Firebase: Error (auth/invalid-api-key).', 'Firebase: Error (auth/project-not-found).',
// or 'Firebase: Error (auth/unauthorized-domain).', ensure these values are correct from your Firebase project settings.
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com", // Required for Auth
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_ID.appspot.com",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// Initialize Firebase
if (typeof firebase !== 'undefined') {
    firebase.initializeApp(firebaseConfig);
    const db = firebase.firestore();
    const auth = firebase.auth(); // Initialize Auth service

    // Get references to elements
    const donationForm = document.getElementById('donationForm');
    const confirmationMessage = document.getElementById('confirmationMessage');
    const errorMessage = document.getElementById('errorMessage');
    const testimonialsContainer = document.getElementById('testimonialsContainer');

    // Elements for story submission (now conditionally displayed)
    const storyForm = document.getElementById('storyForm');
    const storyConfirmationMessage = document.getElementById('storyConfirmationMessage');
    const storyErrorMessage = document.getElementById('storyErrorMessage');
    const storyRestrictedMessage = document.getElementById('storyRestrictedMessage');
    const loginRedirectLink = document.getElementById('loginRedirect'); // For the link inside storyRestrictedMessage
    const storyCommentTextarea = document.getElementById('storyComment'); // Reference the textarea for TinyMCE
    const myStoriesContainer = document.getElementById('myStoriesContainer'); // New: for displaying user's stories
    const myStoriesTableBody = document.getElementById('myStoriesTableBody'); // New: table body for user's stories

    // Elements for registration and authentication
    const registrationForm = document.getElementById('registrationForm');
    const registrationConfirmationMessage = document.getElementById('registrationConfirmationMessage');
    const registrationErrorMessage = document.getElementById('registrationErrorMessage');
    // Removed: showUsersTableBtn and usersTableContainer
    const loginStatusDiv = document.getElementById('loginStatus');
    const logoutBtn = document.getElementById('logoutBtn');
    const googleSignInBtn = document.getElementById('googleSignInBtn');
    const facebookSignInBtn = document.getElementById('facebookSignInBtn');
    const phoneSignInBtn = document.getElementById('phoneSignInBtn');
    const phoneVerificationGroup = document.getElementById('phoneVerificationGroup');
    const phoneNumberInput = document.getElementById('phoneNumber');
    const sendOtpBtn = document.getElementById('sendOtpBtn');
    const otpCodeInput = document.getElementById('otpCode');
    const verifyOtpBtn = document.getElementById('verifyOtpBtn');
    const recaptchaContainer = document.getElementById('recaptcha-container');

    // Elements for Contact Form
    const contactForm = document.getElementById('contactForm');
    const contactConfirmationMessage = document.getElementById('contactConfirmationMessage');
    const contactErrorMessage = document.getElementById('contactErrorMessage');
    
    // For hamburger menu logic
    const hamburgerMenu = document.querySelector('.hamburger-menu');
    const sideNav = document.getElementById('sideNav');
    const closeBtn = document.querySelector('.close-btn');
    const navOverlay = document.getElementById('navOverlay');
    const sideNavLinks = document.querySelectorAll('.side-nav ul li a');
    const loginLink = document.getElementById('loginLink'); // The registration/login link in the side nav

    let confirmationResult; // To store reCAPTCHA verification result for phone auth
    let appVerifier; // To store reCAPTCHA verifier instance

    // --- Initialize TinyMCE for story submission ---
    tinymce.init({
        selector: '#storyComment',
        plugins: 'advlist autolink lists link image charmap print preview anchor searchreplace visualblocks code fullscreen insertdatetime media table paste code help wordcount',
        toolbar: 'undo redo | formatselect | bold italic backcolor | alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | removeformat | help',
        content_css: ['style.css'], // Attempt to apply global styles to editor content
        directionality: 'rtl', // Set TinyMCE direction to RTL
        language: 'ar', // Set TinyMCE language to Arabic
        height: 300,
        menubar: false // Hide menu bar for a simpler UI
    });

    // --- Navigation (Hamburger Menu) Functions & Listeners ---
    function toggleMenu() {
        sideNav.classList.toggle('open');
        navOverlay.classList.toggle('open');
    }

    hamburgerMenu.addEventListener('click', toggleMenu);
    closeBtn.addEventListener('click', toggleMenu);
    navOverlay.addEventListener('click', toggleMenu);

    sideNavLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            document.querySelector(targetId).scrollIntoView({
                behavior: 'smooth'
            });
            toggleMenu(); // Close menu after clicking a link
        });
    });

    // Handle click on the "loginRedirect" link within story restricted message
    loginRedirectLink.addEventListener('click', function(e) {
        e.preventDefault();
        document.querySelector('#registration-section').scrollIntoView({
            behavior: 'smooth'
        });
        // Optionally, ensure the side nav is closed or opened as needed
        if (sideNav.classList.contains('open')) {
            toggleMenu();
        }
    });

    // --- Authentication & User Management --- 

    // Helper function to check if user exists and save to Firestore
    async function checkAndSaveUserToFirestore(user, displayName) {
        const userRef = db.collection('users').doc(user.uid);
        const doc = await userRef.get();
        if (!doc.exists) {
            await userRef.set({
                username: displayName || user.email || user.phoneNumber || 'مستخدم جديد',
                email: user.email || null,
                phoneNumber: user.phoneNumber || null,
                registrationDate: firebase.firestore.FieldValue.serverTimestamp(),
                authMethod: user.providerData && user.providerData.length > 0 ? user.providerData[0].providerId : 'password'
            });
            console.log("New user saved to Firestore:", user.uid);
        } else {
            console.log("User already exists in Firestore:", user.uid);
            // Optionally update existing user data like last login time
            await userRef.update({
                lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
    }

    // User authentication state observer
    auth.onAuthStateChanged(async (user) => {
        updateLoginStatus(user);
        if (user) {
            // User is signed in
            // Ensure TinyMCE is initialized before trying to show the form
            if (tinymce.get('storyComment')) {
                 storyForm.style.display = 'block';
                 storyRestrictedMessage.style.display = 'none';
            } else {
                // If TinyMCE somehow failed to init, fallback or show error
                console.warn('TinyMCE not initialized, story form might not display correctly.');
                storyForm.style.display = 'block';
                storyRestrictedMessage.style.display = 'none';
            }
            myStoriesContainer.classList.remove('hidden');
            await fetchAndDisplayMyStories(user.uid); // Fetch and display user's own stories
        } else {
            // User is signed out
            storyForm.style.display = 'none';
            storyRestrictedMessage.style.display = 'block';
            myStoriesContainer.classList.add('hidden');
            myStoriesTableBody.innerHTML = '<tr><td colspan="4" style="text-align: center;">الرجاء تسجيل الدخول لمشاهدة قصصك.</td></tr>'; // Clear and show message
        }
    });

    function updateLoginStatus(user) {
        if (user) {
            let displayName = user.displayName || user.email || user.phoneNumber || 'مستخدم مجهول';
            loginStatusDiv.innerHTML = `<p style="color: var(--accent-gold);">مرحباً، ${displayName}!</p>`;
            logoutBtn.style.display = 'block';
            loginLink.textContent = 'لوحة التحكم'; // Change text of login link in side nav
            loginLink.href = '#registration-section'; // Keep link to registration for now, or redirect to a profile page
        } else {
            loginStatusDiv.innerHTML = '<p style="color: var(--secondary-white);">لم يتم تسجيل الدخول.</p>';
            logoutBtn.style.display = 'none';
            loginLink.textContent = 'التسجيل/الدخول';
            loginLink.href = '#registration-section';
        }
    }

    logoutBtn.addEventListener('click', async () => {
        try {
            await auth.signOut();
            loginStatusDiv.innerHTML = '<p style="color: green;">تم تسجيل الخروج بنجاح.</p>';
            // Reset phone auth UI components
            phoneVerificationGroup.style.display = 'none';
            phoneNumberInput.value = '';
            otpCodeInput.value = '';
            otpCodeInput.style.display = 'none';
            verifyOtpBtn.style.display = 'none';
            sendOtpBtn.style.display = 'block'; // Make send button visible again
            if (appVerifier) {
                appVerifier.clear(); // Clear reCAPTCHA
                recaptchaContainer.innerHTML = '';
                appVerifier = null;
            }
        } catch (error) {
            console.error("Error during logout:", error);
            loginStatusDiv.innerHTML = `<p style="color: red;">خطأ في تسجيل الخروج: ${error.message}</p>`;
        }
    });

    // Email/Password Registration
    registrationForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const username = document.getElementById('regUsername').value;

        try {
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;
            
            // Optionally update user profile with username
            await user.updateProfile({ displayName: username });

            await checkAndSaveUserToFirestore(user, username);

            registrationConfirmationMessage.style.display = 'block';
            registrationErrorMessage.style.display = 'none';
            registrationForm.reset();
            updateLoginStatus(user);
        } catch (error) {
            console.error("Error during email/password registration:", error);
            registrationErrorMessage.style.display = 'block';
            registrationConfirmationMessage.style.display = 'none';
            let userFriendlyMessage = 'حدث خطأ غير متوقع أثناء التسجيل.';
            switch (error.code) {
                case 'auth/email-already-in-use':
                    userFriendlyMessage = 'هذا البريد الإلكتروني مستخدم بالفعل. يرجى تسجيل الدخول أو استخدام بريد إلكتروني آخر.';
                    break;
                case 'auth/invalid-email':
                    userFriendlyMessage = 'صيغة البريد الإلكتروني غير صحيحة.';
                    break;
                case 'auth/weak-password':
                    userFriendlyMessage = 'كلمة المرور ضعيفة جدًا. يجب أن تتكون من 6 أحرف على الأقل.';
                    break;
                case 'auth/network-request-failed':
                    userFriendlyMessage = 'فشل الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت.';
                    break;
                default:
                    userFriendlyMessage = `خطأ في التسجيل: ${error.message}`; // Fallback to Firebase message
            }
            registrationErrorMessage.querySelector('p').textContent = userFriendlyMessage;
        }
    });

    // Google Sign-In
    googleSignInBtn.addEventListener('click', async () => {
        const provider = new firebase.auth.GoogleAuthProvider();
        try {
            const userCredential = await auth.signInWithPopup(provider);
            const user = userCredential.user;
            await checkAndSaveUserToFirestore(user, user.displayName);
            updateLoginStatus(user);
        } catch (error) {
            console.error("Error during Google sign-in:", error);
            let userFriendlyMessage = 'حدث خطأ غير متوقع أثناء تسجيل الدخول بجوجل.';
            switch (error.code) {
                case 'auth/popup-closed-by-user':
                    userFriendlyMessage = 'تم إلغاء تسجيل الدخول عبر جوجل.';
                    break;
                case 'auth/cancelled-popup-request':
                    userFriendlyMessage = 'هناك طلب تسجيل دخول عبر جوجل قيد التقدم بالفعل.';
                    break;
                case 'auth/auth-domain-config-required':
                case 'auth/unauthorized-domain':
                    userFriendlyMessage = 'خطأ في إعدادات المجال (Domain). يرجى التأكد من إضافة المجال إلى قائمة المجالات المصرح بها في إعدادات Firebase.';
                    break;
                case 'auth/network-request-failed':
                    userFriendlyMessage = 'فشل الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت.';
                    break;
                default:
                    userFriendlyMessage = `خطأ في تسجيل الدخول بجوجل: ${error.message}`;
            }
            loginStatusDiv.innerHTML = `<p style="color: red;">${userFriendlyMessage}</p>`;
        }
    });

    // Facebook Sign-In
    facebookSignInBtn.addEventListener('click', async () => {
        const provider = new firebase.auth.FacebookAuthProvider();
        try {
            const userCredential = await auth.signInWithPopup(provider);
            const user = userCredential.user;
            await checkAndSaveUserToFirestore(user, user.displayName);
            updateLoginStatus(user);
        } catch (error) {
            console.error("Error during Facebook sign-in:", error);
            let userFriendlyMessage = 'حدث خطأ غير متوقع أثناء تسجيل الدخول بفيسبوك.';
            switch (error.code) {
                case 'auth/popup-closed-by-user':
                    userFriendlyMessage = 'تم إلغاء تسجيل الدخول عبر فيسبوك.';
                    break;
                case 'auth/cancelled-popup-request':
                    userFriendlyMessage = 'هناك طلب تسجيل دخول عبر فيسبوك قيد التقدم بالفعل.';
                    break;
                case 'auth/account-exists-with-different-credential':
                    userFriendlyMessage = 'يوجد حساب بهذا البريد الإلكتروني مرتبط بطريقة تسجيل دخول أخرى. يرجى تسجيل الدخول بالطريقة الأصلية.';
                    break;
                case 'auth/auth-domain-config-required':
                case 'auth/unauthorized-domain':
                    userFriendlyMessage = 'خطأ في إعدادات المجال (Domain). يرجى التأكد من إضافة المجال إلى قائمة المجالات المصرح بها في إعدادات Firebase.';
                    break;
                case 'auth/network-request-failed':
                    userFriendlyMessage = 'فشل الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت.';
                    break;
                default:
                    userFriendlyMessage = `خطأ في تسجيل الدخول بفيسبوك: ${error.message}`;
            }
            loginStatusDiv.innerHTML = `<p style="color: red;">${userFriendlyMessage}</p>`;
        }
    });

    // Phone Sign-In (with reCAPTCHA)
    phoneSignInBtn.addEventListener('click', () => {
        phoneVerificationGroup.style.display = 'flex'; // Show phone input fields

        // Initialize reCAPTCHA if not already done
        if (!appVerifier) {
            window.recaptchaVerifier = new firebase.auth.RecaptchaVerifier(recaptchaContainer, {
                'size': 'normal', // 'normal' or 'invisible'
                'callback': (response) => {
                    console.log('reCAPTCHA verified!');
                    sendOtpBtn.disabled = false; // Enable send OTP button after reCAPTCHA is solved
                },
                'expired-callback': () => {
                    console.log('reCAPTCHA expired.');
                    sendOtpBtn.disabled = true;
                    recaptchaContainer.innerHTML = '';
                    appVerifier = null;
                },
                'error-callback': (error) => {
                    console.error('reCAPTCHA error:', error);
                    loginStatusDiv.innerHTML = `<p style="color: red;">خطأ في reCAPTCHA. يرجى إعادة تحميل الصفحة.</p>`;
                    sendOtpBtn.disabled = true;
                }
            });
            appVerifier = window.recaptchaVerifier;
            appVerifier.render().then(function(widgetId) {
                console.log('reCAPTCHA rendered with ID:', widgetId);
                sendOtpBtn.disabled = true; // Disable send button until reCAPTCHA is solved
            }).catch(error => {
                console.error('Error rendering reCAPTCHA:', error);
                loginStatusDiv.innerHTML = `<p style="color: red;">فشل في تحميل reCAPTCHA: ${error.message}. يرجى التحقق من إعدادات Firebase reCAPTCHA.</p>`;
                sendOtpBtn.disabled = true;
            });
        } else {
            console.log('reCAPTCHA already rendered.');
            // If reCAPTCHA is already rendered, just enable send button if it was disabled (e.g., after a failed attempt)
            sendOtpBtn.disabled = false;
        }
    });

    sendOtpBtn.addEventListener('click', async () => {
        const phoneNumber = phoneNumberInput.value;
        if (!phoneNumber) {
            loginStatusDiv.innerHTML = '<p style="color: red;">الرجاء إدخال رقم الهاتف.</p>';
            return;
        }
        
        const phoneRegex = /^\+213[0-9]{9}$/; // Example for Algerian numbers: +213555123456 (05, 06, 07)
        if (!phoneRegex.test(phoneNumber)) {
            loginStatusDiv.innerHTML = '<p style="color: red;">الرجاء إدخال رقم هاتف جزائري صحيح بصيغة دولية (مثال: +213555123456).</p>';
            return;
        }

        try {
            loginStatusDiv.innerHTML = '<p style="color: yellow;">جارٍ إرسال رمز التحقق...</p>';
            // Ensure reCAPTCHA is explicitly verified or invisible for this call
            confirmationResult = await auth.signInWithPhoneNumber(phoneNumber, appVerifier);
            loginStatusDiv.innerHTML = '<p style="color: green;">تم إرسال رمز التحقق إلى رقمك. يرجى إدخاله أدناه.</p>';
            sendOtpBtn.style.display = 'none'; // Hide send button
            otpCodeInput.style.display = 'block'; // Show OTP input
            verifyOtpBtn.style.display = 'block'; // Show verify button
        } catch (error) {
            console.error("Error during OTP sending:", error);
            let userFriendlyMessage = 'حدث خطأ غير متوقع أثناء إرسال رمز التحقق.';
            switch (error.code) {
                case 'auth/invalid-phone-number':
                    userFriendlyMessage = 'رقم الهاتف غير صالح.';
                    break;
                case 'auth/quota-exceeded':
                    userFriendlyMessage = 'تم تجاوز الحد الأقصى لمحاولات إرسال رمز التحقق لهذا الرقم. يرجى المحاولة لاحقًا.';
                    break;
                case 'auth/captcha-check-failed':
                    userFriendlyMessage = 'فشل التحقق من reCAPTCHA. يرجى إعادة المحاولة.';
                    if (appVerifier) appVerifier.clear(); // Clear reCAPTCHA widget
                    recaptchaContainer.innerHTML = '';
                    appVerifier = null;
                    break;
                case 'auth/missing-phone-number':
                    userFriendlyMessage = 'الرجاء إدخال رقم الهاتف.';
                    break;
                case 'auth/network-request-failed':
                    userFriendlyMessage = 'فشل الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت.';
                    break;
                default:
                    userFriendlyMessage = `خطأ في إرسال رمز التحقق: ${error.message}`;
            }
            loginStatusDiv.innerHTML = `<p style="color: red;">${userFriendlyMessage}</p>`;
            // Re-enable send OTP button if reCAPTCHA fails or other issues occur
            sendOtpBtn.style.display = 'block';
        }
    });

    verifyOtpBtn.addEventListener('click', async () => {
        const otpCode = otpCodeInput.value;
        if (!otpCode) {
            loginStatusDiv.innerHTML = '<p style="color: red;">الرجاء إدخال رمز التحقق.</p>';
            return;
        }

        try {
            loginStatusDiv.innerHTML = '<p style="color: yellow;">جارٍ التحقق من الرمز...</p>';
            const userCredential = await confirmationResult.confirm(otpCode);
            const user = userCredential.user;
            await checkAndSaveUserToFirestore(user, user.phoneNumber); // Use phone number as display name placeholder
            updateLoginStatus(user);
            
            // Reset UI for phone verification
            phoneVerificationGroup.style.display = 'none';
            phoneNumberInput.value = '';
            otpCodeInput.value = '';
            otpCodeInput.style.display = 'none';
            verifyOtpBtn.style.display = 'none';
            sendOtpBtn.style.display = 'block'; // Make send button visible again
            if (appVerifier) {
                appVerifier.clear(); // Clear reCAPTCHA after successful auth
                recaptchaContainer.innerHTML = '';
                appVerifier = null;
            }

        } catch (error) {
            console.error("Error during OTP verification:", error);
            let userFriendlyMessage = 'حدث خطأ غير متوقع أثناء التحقق من الرمز.';
            switch (error.code) {
                case 'auth/invalid-verification-code':
                    userFriendlyMessage = 'رمز التحقق غير صحيح أو انتهت صلاحيته.';
                    break;
                case 'auth/code-expired':
                    userFriendlyMessage = 'رمز التحقق منتهي الصلاحية. يرجى طلب رمز جديد.';
                    break;
                case 'auth/network-request-failed':
                    userFriendlyMessage = 'فشل الاتصال بالخادم. يرجى التحقق من اتصالك بالإنترنت.';
                    break;
                default:
                    userFriendlyMessage = `خطأ في التحقق من الرمز: ${error.message}`;
            }
            loginStatusDiv.innerHTML = `<p style="color: red;">${userFriendlyMessage}</p>`;
        }
    });

    // --- My Stories Display ---
    async function fetchAndDisplayMyStories(userId) {
        myStoriesTableBody.innerHTML = ''; // Clear existing rows
        try {
            const snapshot = await db.collection('stories')
                                    .where('userId', '==', userId)
                                    .orderBy('timestamp', 'desc')
                                    .get();
            if (snapshot.empty) {
                myStoriesTableBody.innerHTML = '<tr><td colspan="4" style="text-align: center;">لم تشارك أي قصص بعد.</td></tr>';
                return;
            }

            snapshot.forEach(doc => {
                const storyData = doc.data();
                const row = myStoriesTableBody.insertRow();
                const storyDate = storyData.timestamp ? new Date(storyData.timestamp.toDate()).toLocaleDateString('ar-DZ') : 'غير متاح';
                row.innerHTML = `
                    <td data-label="العنوان">${storyData.title}</td>
                    <td data-label="التاريخ">${storyDate}</td>
                    <td data-label="الموقع">${storyData.location || 'غير متاح'}</td>
                    <td data-label="الإجراءات"><button class="view-story-btn submit-button small-button" data-story-id="${doc.id}">عرض</button></td>
                `;
            });
            // Add event listeners for "View" buttons
            myStoriesTableBody.querySelectorAll('.view-story-btn').forEach(button => {
                button.addEventListener('click', (e) => {
                    const storyId = e.target.dataset.storyId;
                    const story = snapshot.docs.find(d => d.id === storyId).data();
                    // Use a more user-friendly modal or div instead of alert for rich content
                    alert(`عنوان: ${story.title}\n\nالقصة:\n${story.comment.replace(/<[^>]*>?/gm, '')}\n\nالموقع: ${story.location || 'غير متاح'}\nالناشر: ${story.donorName}`); 
                });
            });

        } catch (error) {
            console.error("Error fetching user's stories:", error);
            myStoriesTableBody.innerHTML = `<tr><td colspan="4" style="color: red; text-align: center;">خطأ في تحميل قصصك: ${error.message}</td></tr>`;
        }
    }

    // --- Donation Form Submission ---
    donationForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const donorName = document.getElementById('donorName').value;
        const itemType = document.getElementById('itemType').value;
        const description = document.getElementById('description').value;
        const pickupLocation = document.getElementById('pickupLocation').value;
        // For itemImage, Firebase Storage integration would be needed.
        // For now, we'll proceed without image upload.

        try {
            await db.collection('donations').add({
                donorName,
                itemType,
                description,
                pickupLocation,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });

            confirmationMessage.style.display = 'block';
            errorMessage.style.display = 'none';
            donationForm.reset();
            // Clear any previous error messages
            errorMessage.querySelector('p').textContent = 'عذرًا، حدث خطأ أثناء إرسال تبرعك. يرجى المحاولة مرة أخرى.';
        } catch (error) {
            console.error("Error adding donation:", error);
            errorMessage.style.display = 'block';
            confirmationMessage.style.display = 'none';
            errorMessage.querySelector('p').textContent = `عذرًا، حدث خطأ أثناء إرسال تبرعك: ${error.message}`;
        }
    });

    // --- Story Submission ---
    storyForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const storyDonorName = document.getElementById('storyDonorName').value;
        const storyLocation = document.getElementById('storyLocation').value;
        const storyTitle = document.getElementById('storyTitle').value;
        // Get content from TinyMCE editor instead of raw textarea
        const storyComment = tinymce.get('storyComment').getContent(); 
        const currentUser = auth.currentUser;

        if (!currentUser) {
            storyErrorMessage.style.display = 'block';
            storyErrorMessage.querySelector('p').textContent = 'يجب تسجيل الدخول لمشاركة قصتك.';
            storyConfirmationMessage.style.display = 'none';
            return;
        }

        try {
            await db.collection('stories').add({
                userId: currentUser.uid,
                donorName: storyDonorName || currentUser.displayName || currentUser.email || 'مجهول',
                location: storyLocation,
                title: storyTitle,
                comment: storyComment,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });

            storyConfirmationMessage.style.display = 'block';
            storyErrorMessage.style.display = 'none';
            // Reset TinyMCE editor content
            tinymce.get('storyComment').setContent(''); 
            storyForm.reset(); // This will clear other form fields, but not TinyMCE content directly
            // Clear any previous error messages
            storyErrorMessage.querySelector('p').textContent = 'عذرًا، حدث خطأ أثناء نشر قصتك. يرجى المحاولة مرة أخرى.';
            await fetchAndDisplayTestimonials(); // Refresh testimonials after new story submission
            if (currentUser) { // Also refresh the user's own stories table
                await fetchAndDisplayMyStories(currentUser.uid);
            }
        } catch (error) {
            console.error("Error adding story:", error);
            storyErrorMessage.style.display = 'block';
            storyConfirmationMessage.style.display = 'none';
            storyErrorMessage.querySelector('p').textContent = `عذرًا، حدث خطأ أثناء نشر قصتك: ${error.message}`;
        }
    });

    // --- Testimonials Display ---
    async function fetchAndDisplayTestimonials() {
        testimonialsContainer.innerHTML = ''; // Clear existing testimonials
        try {
            const snapshot = await db.collection('stories').orderBy('timestamp', 'desc').get();
            if (snapshot.empty) {
                testimonialsContainer.innerHTML = '<p style="text-align: center; color: var(--text-light);">لا توجد قصص بعد. كن أول من يشارك قصته!</p>';
                return;
            }

            snapshot.forEach(doc => {
                const storyData = doc.data();
                const testimonialCard = document.createElement('div');
                testimonialCard.classList.add('testimonial-card');
                // Use innerHTML to render HTML content from TinyMCE
                testimonialCard.innerHTML = `
                    <h3>"${storyData.title}"</h3>
                    <p>${storyData.comment}</p>
                    <span class="donor-name">- ${storyData.donorName}, ${storyData.location || 'الجزائر'}</span>
                `;
                testimonialsContainer.appendChild(testimonialCard);
            });
        } catch (error) {
            console.error("Error fetching testimonials:", error);
            testimonialsContainer.innerHTML = `<p style="color: red; text-align: center;">خطأ في تحميل القصص: ${error.message}</p>`;
        }
    }

    // Call this on page load to display existing testimonials
    fetchAndDisplayTestimonials();

    // --- Contact Form Submission ---
    contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(contactForm);
        const object = {};
        formData.forEach((value, key) => object[key] = value);
        const json = JSON.stringify(object);

        try {
            // IMPORTANT: To receive messages at hadjadjaoulmoustapha@gmail.com, you MUST
            // create a Formspree form associated with that email and replace 'YOUR_FORMSPREE_FORM_ID'
            // with the actual ID (e.g., 'f/abcdefg'). Find your form ID at https://formspree.io/.
            const response = await fetch(contactForm.action, {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json'
                },
                body: json
            });

            if (response.ok) {
                contactConfirmationMessage.style.display = 'block';
                contactErrorMessage.style.display = 'none';
                contactForm.reset();
            } else {
                const data = await response.json();
                let msg = data.errors ? data.errors.map(err => err.message).join(', ') : 'حدث خطأ غير معروف.';
                contactErrorMessage.style.display = 'block';
                contactConfirmationMessage.style.display = 'none';
                contactErrorMessage.querySelector('p').textContent = `عذراً، لم يتم إرسال الرسالة: ${msg}`;
            }
        } catch (error) {
            console.error("Error sending contact form:", error);
            contactErrorMessage.style.display = 'block';
            contactConfirmationMessage.style.display = 'none';
            contactErrorMessage.querySelector('p').textContent = `عذراً، حدث خطأ أثناء إرسال الرسالة: ${error.message}`;
        }
    });

    // --- Map Initialization ---
    const donationMapDiv = document.getElementById('donationMap');
    if (donationMapDiv && typeof L !== 'undefined') {
        const map = L.map('donationMap').setView([28.0339, 1.6596], 6); // Centered on Algeria

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);

        // Example markers for major cities in Algeria (can be dynamically loaded from donations later)
        L.marker([36.7538, 3.0588]).addTo(map)
            .bindPopup('<b>الجزائر العاصمة</b><br>نقطة تبرع رئيسية.')
            .openPopup();
        
        L.marker([35.6911, -0.6416]).addTo(map)
            .bindPopup('<b>وهران</b><br>مركز تجميع في الغرب.')
            .openPopup();
        
        L.marker([36.3650, 6.6147]).addTo(map)
            .bindPopup('<b>قسنطينة</b><br>نقطة تبرع نشطة.')
            .openPopup();

        console.log("Map initialized successfully.");
    } else {
        console.warn("Leaflet or #donationMap not found. Map not initialized.");
    }

} else {
    console.error("Firebase SDK not loaded. Please check your script imports in index.html.");
}
