import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    query,
    where,
    onSnapshot,
    serverTimestamp,
    deleteDoc,
    doc,
    updateDoc,
    getDoc,
    getDocs
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";


// ========================================
// FIREBASE CONFIG
// ========================================

const firebaseConfig = {
    apiKey: "AIzaSyDRFDnGegA8uZ9l18MBfrsrgZ6y6P50yVE",
    authDomain: "campuscare05.firebaseapp.com",
    projectId: "campuscare05",
    storageBucket: "campuscare05.firebasestorage.app",
    messagingSenderId: "1021509735794",
    appId: "1:1021509735794:web:424d7957c7ab7552b79eb",
    measurementId: "G-M1LEH8ZRCL"
};


// ========================================
// INITIALIZE FIREBASE
// ========================================

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

const db = getFirestore(app);


// ========================================
// GLOBAL
// ========================================

let complaintsUnsubscribe = null;

// ========================================
// ADMIN ACCOUNT
// ========================================

const ADMIN_EMAIL = "admin@campuscare.com";


// ========================================
// LOGIN MODAL
// ========================================

window.showLogin = function () {

    document.getElementById("loginModal").style.display = "flex";

};


window.closeLogin = function () {

    document.getElementById("loginModal").style.display = "none";

};


// ========================================
// REGISTER
// ========================================

window.register = async function () {

    const email =
        document.getElementById("email").value.trim();

    const password =
        document.getElementById("password").value;


    if (!email || !password) {

        alert("Please enter email and password.");

        return;
    }


    if (password.length < 6) {

        alert("Password must contain at least 6 characters.");

        return;
    }


    try {

        await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );

        alert("Account created successfully!");

    }

    catch (error) {

        console.error(error);

        if (error.code === "auth/email-already-in-use") {

            alert(
                "This email is already registered. Please login."
            );

        }

        else {

            alert(
                "Registration failed: " + error.message
            );

        }

    }

};


// ========================================
// LOGIN
// ========================================

window.login = async function () {

    const email =
        document.getElementById("email").value.trim();

    const password =
        document.getElementById("password").value;


    if (!email || !password) {

        alert("Please enter email and password.");

        return;
    }


    try {

        await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

    }

    catch (error) {

        console.error(error);

        if (
            error.code === "auth/invalid-credential" ||
            error.code === "auth/wrong-password" ||
            error.code === "auth/user-not-found"
        ) {

            alert("Incorrect email or password.");

        }

        else {

            alert(
                "Login failed: " + error.message
            );

        }

    }

};


// ========================================
// AUTH STATE
// ========================================

// ========================================
// AUTH STATE
// ========================================

onAuthStateChanged(auth, (user) => {

    const landingPage =
        document.getElementById("landingPage");

    const dashboardPage =
        document.getElementById("dashboardPage");

    const adminPage =
        document.getElementById("adminPage");

    const loginModal =
        document.getElementById("loginModal");


    if (user) {

        // Hide landing page and login modal
        landingPage.style.display = "none";
        loginModal.style.display = "none";
        loadStudentAnnouncements();


        // ========================================
        // ADMIN LOGIN
        // ========================================

        if (user.email === ADMIN_EMAIL) {

            dashboardPage.style.display = "none";
            adminPage.style.display = "block";

            loadAdminComplaints();
            loadAnnouncements();

        }


        // ========================================
        // STUDENT LOGIN
        // ========================================

        else {

            adminPage.style.display = "none";
            dashboardPage.style.display = "block";


            const sidebarEmail =
                document.getElementById("sidebarEmail");

            if (sidebarEmail) {

                sidebarEmail.textContent = user.email;

            }


            // Load student's complaints
            loadMyComplaints(user);

            loadNotifications(user);

            // Update student's statistics
            updateStatistics(user);

        }

    }


    // ========================================
    // LOGGED OUT
    // ========================================

    else {

        landingPage.style.display = "block";

        dashboardPage.style.display = "none";

        if (adminPage) {

            adminPage.style.display = "none";

        }


        if (complaintsUnsubscribe) {

            complaintsUnsubscribe();

            complaintsUnsubscribe = null;

        }

    }

});

window.deleteComplaint = async function (complaintId) {

    const user = auth.currentUser;

    if (!user) {
        alert("Please login first.");
        return;
    }

    try {

        const complaintRef = doc(
            db,
            "complaints",
            complaintId
        );

        const complaintSnapshot = await getDoc(
            complaintRef
        );

        if (!complaintSnapshot.exists()) {
            alert("Complaint not found.");
            return;
        }

        const complaint = complaintSnapshot.data();

        // Admin can delete any complaint
        const isAdmin =
            user.email === ADMIN_EMAIL;

        // Student can delete only their own Pending complaint
        if (
            !isAdmin &&
            (
                complaint.userId !== user.uid ||
                complaint.status !== "Pending"
            )
        ) {
            alert(
                "You can only delete your own pending complaints."
            );
            return;
        }

        // Confirmation
        const confirmMessage = isAdmin
            ? "Are you sure you want to permanently delete this complaint?"
            : "Are you sure you want to delete this complaint?";

        if (!confirm(confirmMessage)) {
            return;
        }

        // Delete complaint
        await deleteDoc(complaintRef);

        alert(
            isAdmin
                ? "Complaint deleted successfully by admin!"
                : "Complaint deleted successfully!"
        );

    } catch (error) {

        console.error(
            "Delete complaint error:",
            error
        );

        alert(
            "Delete failed: " +
            error.message
        );
    }

};


window.updateComplaintStatus = async function (
    complaintId,
    newStatus,
    selectElement
) {

    try {

        await updateDoc(
            doc(db, "complaints", complaintId),
            {
                status: newStatus
            }
        );

        selectElement.classList.remove(
            "pending",
            "in-progress",
            "resolved"
        );

        selectElement.classList.add(
            getStatusClass(newStatus)
        );

    } catch (error) {

        console.error(error);

        alert("Unable to update complaint status.");

    }

};

// ================= ADMIN NAVIGATION =================

window.showAdminSection = function (sectionId) {

    const sections =
        document.querySelectorAll(".dashboard-section");

    const navItems =
        document.querySelectorAll(".side-nav .nav-item");


    // Hide all sections
    sections.forEach(section => {
        section.style.display = "none";
    });


    // Remove active from all sidebar buttons
    navItems.forEach(button => {
        button.classList.remove("active");
    });


    // Show selected section
    const selectedSection =
        document.getElementById(sectionId);

    if (selectedSection) {

        selectedSection.style.display = "block";

    } else {

        console.error(
            "Admin section not found:",
            sectionId
        );

        return;
    }


    // Activate the clicked sidebar button
    navItems.forEach(button => {

        const onclickValue =
            button.getAttribute("onclick");

        if (
            onclickValue &&
            onclickValue.includes(
                `showAdminSection('${sectionId}')`
            )
        ) {
            button.classList.add("active");
        }

    });

};

// ========================================
// LOGOUT
// ========================================

window.logout = async function () {

    try {

        await signOut(auth);

    }

    catch (error) {

        console.error(error);

        alert("Logout failed.");

    }

};

// ========================================
// PROFILE
// ========================================

window.openProfile = function () {

    const user = auth.currentUser;

    const profileModal =
        document.getElementById("profileModal");

    const profileEmail =
        document.getElementById("profileEmail");

    if (!profileModal) {
        alert("Profile modal not found!");
        return;
    }

    // Put the modal directly inside <body>
    // This prevents hidden parent containers from hiding it.
    if (profileModal.parentElement !== document.body) {
        document.body.appendChild(profileModal);
    }

    // Show user email
    if (profileEmail) {
        profileEmail.textContent =
            user ? user.email : "Not available";
    }

    // Force profile modal to appear
    profileModal.style.display = "flex";
    profileModal.style.position = "fixed";
    profileModal.style.inset = "0";
    profileModal.style.width = "100vw";
    profileModal.style.height = "100vh";
    profileModal.style.background = "rgba(15, 23, 42, 0.6)";
    profileModal.style.alignItems = "center";
    profileModal.style.justifyContent = "center";
    profileModal.style.zIndex = "999999";
};


window.closeProfile = function () {

    const profileModal =
        document.getElementById("profileModal");

    if (profileModal) {
        profileModal.style.display = "none";
    }

};

// ========================================
// DASHBOARD NAVIGATION
// ========================================

window.showDashboardSection = function (section) {

    const sections = {

        dashboard: "dashboardSection",

        complaints: "complaintsSection",

        newComplaint: "newComplaintSection",

        statistics: "statisticsSection"

    };


    Object.values(sections).forEach(id => {

        document
            .getElementById(id)
            .classList.add("hidden-section");

    });


    document
        .getElementById(sections[section])
        .classList.remove("hidden-section");


    document
        .querySelectorAll(".nav-item")
        .forEach(button => {

            button.classList.remove("active");

        });


    const navButtons =
        document.querySelectorAll(".nav-item");


    if (section === "dashboard") {

        navButtons[0].classList.add("active");

    }

    else if (section === "complaints") {

        navButtons[1].classList.add("active");

    }

    else if (section === "newComplaint") {

        navButtons[2].classList.add("active");

    }

    else if (section === "statistics") {

        navButtons[3].classList.add("active");

    }


    document
        .querySelector(".sidebar")
        .classList.remove("mobile-open");

};


// ========================================
// MOBILE SIDEBAR
// ========================================

window.toggleSidebar = function () {

    document
        .querySelector(".sidebar")
        .classList.toggle("mobile-open");

};


// ========================================
// REAL COMPLAINT SUBMISSION
// ========================================

window.submitComplaint = async function () {

    const user = auth.currentUser;


    if (!user) {

        alert("Please login first.");

        return;

    }


    const title =
        document.getElementById("complaintTitle").value.trim();

    const category =
        document.getElementById("complaintCategory").value;

    const location =
        document.getElementById("complaintLocation").value.trim();

    const priority =
        document.getElementById("complaintPriority").value;

    const description =
        document.getElementById("complaintDescription").value.trim();


    if (!title || !category || !location || !description) {

        alert("Please fill in all required fields.");

        return;

    }


    try {

        const complaintRef = await addDoc(
            collection(db, "complaints"),
            {
                title: title,
                category: category,
                location: location,
                priority: priority,
                description: description,
                status: "Pending",
                userEmail: user.email,
                userId: user.uid,
                createdAt: serverTimestamp()
            }
        );
        
        await addDoc(
            collection(db, "notifications"),
            {
                userId: user.uid,
                title: "Complaint Submitted",
                message: `Your complaint "${title}" has been submitted successfully.`,
                type: "complaint",
                complaintId: complaintRef.id,
                read: false,
                createdAt: serverTimestamp()
            }
        );


        alert(
            "Complaint submitted successfully!"
        );


        // Clear form

        document.getElementById("complaintTitle").value = "";

        document.getElementById("complaintCategory").value = "";

        document.getElementById("complaintLocation").value = "";

        document.getElementById("complaintPriority").value = "Normal";

        document.getElementById("complaintDescription").value = "";


        // Go to complaints

        showDashboardSection("complaints");

    }

    catch (error) {

        console.error(error);

        alert(
            "Could not submit complaint: " +
            error.message
        );

    }

};


// ========================================
// LOAD REAL USER COMPLAINTS
// ========================================

function loadMyComplaints(user) {

    const complaintsContainer =
        document.querySelector(
            "#complaintsSection .complaint-list"
        );


    if (!complaintsContainer) {

        return;

    }


    if (complaintsUnsubscribe) {

        complaintsUnsubscribe();

    }


    const complaintsQuery = query(
        collection(db, "complaints"),
        where("userId", "==", user.uid),
    );


    complaintsUnsubscribe =
        onSnapshot(
            complaintsQuery,

            (snapshot) => {

                complaintsContainer.innerHTML = "";


                if (snapshot.empty) {

                    complaintsContainer.innerHTML = `
                        <div class="empty-state">
                            <div>📋</div>
                            <h3>No complaints yet</h3>
                            <p>
                                You haven't submitted any
                                complaints.
                            </p>
                        </div>
                    `;

                    return;

                }


                snapshot.forEach((doc) => {

                    const complaint = doc.data();


                    const icon =
                        getComplaintIcon(
                            complaint.category
                        );


                    const row = document.createElement("div");
                    row.className = "complaint-row";
                    const complaintId = doc.id;
                    row.dataset.complaintId = complaintId;
                    row.addEventListener("click", function () {
                        console.log(
                            "Complaint clicked:",
                            this.dataset.complaintId
                        );

                        openComplaintDetails(
                            this.dataset.complaintId
                        );
                    });


                    row.innerHTML = `

                        <div class="complaint-icon">
                            ${icon}
                        </div>

                        <div class="complaint-info">

                            <strong>
                                ${escapeHTML(complaint.title)}
                            </strong>

                            <span>
                                ${escapeHTML(complaint.location)}
                                •
                                ${escapeHTML(complaint.category)}
                            </span>

                        </div>

                        <div class="status ${getStatusClass(complaint.status)}">
                            ${escapeHTML(complaint.status)}
                        </div>

                        ${
                            complaint.status === "Pending"
                            ? `
                            <button class="delete-complaint-btn" onclick="deleteComplaint('${doc.id}')" title="Delete complaint">
                            🗑️
                            </button>
                            `
                            : ""
                        }
                        `;

                        const statusSelect = row.querySelector(".admin-status-select");
                        if (statusSelect) {
                            statusSelect.addEventListener(
                                "click",
                                function (event) {
                                    event.stopPropagation();
                                }
                            );
                        }
                        const deleteButton =
                        row.querySelector(".admin-delete-btn");
                        if (deleteButton) {
                            deleteButton.addEventListener(
                                "click",
                                function (event) {
                                    event.stopPropagation();
                                }
                            );
                        }

                    complaintsContainer.appendChild(row);

                });

            },

            (error) => {

                console.error(error);

                complaintsContainer.innerHTML = `
                    <div class="empty-state">
                        Unable to load complaints.
                    </div>
                `;

            }
        );

}

// ========================================
// LOAD ADMIN COMPLAINTS
// ========================================

let allAdminComplaints = [];
let adminComplaintsUnsubscribe = null;

function loadAdminComplaints() {

    const complaintsContainer =
        document.getElementById("adminComplaintsList");

    if (!complaintsContainer) {
        return;
    }

    if (adminComplaintsUnsubscribe) {
        adminComplaintsUnsubscribe();
    }

    const complaintsQuery =
        query(
            collection(db, "complaints")
        );

    adminComplaintsUnsubscribe =
        onSnapshot(

            complaintsQuery,

            (snapshot) => {

                allAdminComplaints = [];

                snapshot.forEach((complaintDoc) => {

                    allAdminComplaints.push({
                        id: complaintDoc.id,
                        ...complaintDoc.data()
                    });

                });

                renderAdminComplaints(allAdminComplaints);

                updateAdminStatistics(snapshot);

            },

            (error) => {

                console.error(
                    "Error loading admin complaints:",
                    error
                );

                complaintsContainer.innerHTML = `
                    <div class="empty-state">
                        <div>⚠️</div>
                        <h3>Unable to load complaints</h3>
                        <p>Please try again.</p>
                    </div>
                `;

            }
        );
}

// ========================================
// RENDER ADMIN COMPLAINTS
// ========================================

function renderAdminComplaints(complaints) {

    const complaintsContainer =
        document.getElementById("adminComplaintsList");

    if (!complaintsContainer) {
        return;
    }

    complaintsContainer.innerHTML = "";

    if (complaints.length === 0) {

        complaintsContainer.innerHTML = `
            <div class="empty-state">
                <div>📋</div>

                <h3>No complaints found</h3>

                <p>
                    Try changing your search or filters.
                </p>
            </div>
        `;

        return;
    }

    complaints.forEach((complaint) => {

        const complaintId = complaint.id;

        const icon =
            getComplaintIcon(
                complaint.category
            );

        const row =
            document.createElement("div");

        row.className =
            "complaint-row";

        row.onclick = function () {
            openComplaintDetails(complaintId);
        };

        row.innerHTML = `
            <div class="complaint-icon">
                ${icon}
            </div>

            <div class="complaint-info">

                <strong>
                    ${escapeHTML(complaint.title || "Untitled")}
                </strong>

                <span>
                    ${escapeHTML(complaint.location || "Unknown")}
                    •
                    ${escapeHTML(complaint.category || "Other")}
                </span>

                <small>
                    Student:
                    ${escapeHTML(complaint.userEmail || "Unknown")}
                    <br>

                    Priority:
                    ${escapeHTML(complaint.priority || "Normal")}
                </small>

            </div>

            <select class="admin-status-select" onchange="updateComplaintStatus(
            '${complaintId}',
            this.value,
            this
            )">

                <option
                    value="Pending"
                    ${complaint.status === "Pending" ? "selected" : ""}
                >
                    🟠 Pending
                </option>

                <option
                    value="In Progress"
                    ${complaint.status === "In Progress" ? "selected" : ""}
                >
                    🔵 In Progress
                </option>

                <option
                    value="Resolved"
                    ${complaint.status === "Resolved" ? "selected" : ""}
                >
                    🟢 Resolved
                </option>

            </select>

            <button
                class="admin-delete-btn"
                onclick="deleteComplaint('${complaintId}')"
                title="Delete complaint"
            >
                🗑️
            </button>
        
        `;

        complaintsContainer.appendChild(row);

    });
}

// ========================================
// FILTER ADMIN COMPLAINTS
// ========================================

window.filterAdminComplaints = function () {

    const searchInput =
        document.getElementById("adminComplaintSearch");

    const statusFilter =
        document.getElementById("adminStatusFilter");

    const categoryFilter =
        document.getElementById("adminCategoryFilter");

    const search =
        searchInput
            ? searchInput.value.toLowerCase().trim()
            : "";

    const selectedStatus =
        statusFilter
            ? statusFilter.value
            : "all";

    const selectedCategory =
        categoryFilter
            ? categoryFilter.value
            : "all";


    const filteredComplaints =
        allAdminComplaints.filter((complaint) => {

            const title =
                (complaint.title || "").toLowerCase();

            const email =
                (complaint.userEmail || "").toLowerCase();

            const category =
                (complaint.category || "").toLowerCase();

            const location =
                (complaint.location || "").toLowerCase();


            const matchesSearch =
                !search ||
                title.includes(search) ||
                email.includes(search) ||
                category.includes(search) ||
                location.includes(search);


            const matchesStatus =
                selectedStatus === "all" ||
                complaint.status === selectedStatus;


            const matchesCategory =
                selectedCategory === "all" ||
                complaint.category === selectedCategory;


            return (
                matchesSearch &&
                matchesStatus &&
                matchesCategory
            );

        });


    renderAdminComplaints(filteredComplaints);
};

// ========================================
// UPDATE COMPLAINT STATUS
// ========================================

window.updateComplaintStatus = async function (
    complaintId,
    newStatus,
    selectElement
) {

    const user = auth.currentUser;

    if (!user) {

        alert("Please login first.");

        return;

    }

    if (user.email !== ADMIN_EMAIL) {

        alert("Admin access required.");

        return;

    }

    try {

        // Get the complaint from Firestore
        const complaintRef =
            doc(db, "complaints", complaintId);

        const complaintSnap =
            await getDoc(complaintRef);

        if (!complaintSnap.exists()) {

            alert("Complaint not found.");

            return;

        }

        const complaint =
            complaintSnap.data();

        // Update complaint status
        await updateDoc(
            complaintRef,
            {
                status: newStatus
            }
        );

        // Update dropdown color
        if (selectElement) {

            selectElement.classList.remove(
                "pending",
                "in-progress",
                "resolved"
            );

            selectElement.classList.add(
                getStatusClass(newStatus)
            );

        }

        // ========================================
        // CREATE STUDENT NOTIFICATION
        // ========================================

        let notificationTitle =
            "Complaint Status Updated";

        let notificationMessage =
            `Your complaint "${complaint.title}" is now ${newStatus}.`;

        let notificationType =
            "status";

        // Special notification for resolved
        if (newStatus === "Resolved") {

            notificationTitle =
                "Complaint Resolved";

            notificationMessage =
                `Your complaint "${complaint.title}" has been resolved.`;

            notificationType =
                "resolved";

        }

        // Save notification in Firestore
        await addDoc(
            collection(db, "notifications"),
            {
                userId: complaint.userId,

                title: notificationTitle,

                message: notificationMessage,

                type: notificationType,

                complaintId: complaintId,

                read: false,

                createdAt: serverTimestamp()
            }
        );

        console.log(
            "Complaint status updated successfully."
        );

        console.log(
            "Notification created for:",
            complaint.userId
        );

    }

    catch (error) {

        console.error(
            "STATUS UPDATE ERROR:",
            error
        );

        alert(
            "Could not update complaint: " +
            error.message
        );

    }

};

// ========================================
// CREATE CAMPUS ANNOUNCEMENT
// ========================================

window.createAnnouncement = async function () {

    const titleInput =
        document.getElementById("announcementTitle");

    const messageInput =
        document.getElementById("announcementMessage");

    const title =
        titleInput.value.trim();

    const message =
        messageInput.value.trim();


    if (!title || !message) {

        alert("Please enter both a title and announcement message.");

        return;
    }


    try {

        await addDoc(
            collection(db, "announcements"),
            {
                title: title,
                message: message,
                createdAt: serverTimestamp()
            }
        );


        titleInput.value = "";
        messageInput.value = "";


        alert("Announcement published successfully!");


    } catch (error) {

        console.error(
            "Announcement error:",
            error
        );

        alert(
            "Unable to publish announcement: " +
            error.message
        );

    }

};

// ========================================
// LOAD CAMPUS ANNOUNCEMENTS
// ========================================

let announcementsUnsubscribe = null;

function loadAnnouncements() {

    const announcementsList =
        document.getElementById("adminAnnouncementsList");

    if (!announcementsList) {
        return;
    }

    const announcementsQuery =
        query(
            collection(db, "announcements")
        );

    if (announcementsUnsubscribe) {
        announcementsUnsubscribe();
    }

    announcementsUnsubscribe =
        onSnapshot(
            announcementsQuery,
            (snapshot) => {

                announcementsList.innerHTML = "";

                if (snapshot.empty) {

                    announcementsList.innerHTML = `
                        <div class="empty-state">
                            📢
                            <h3>No announcements yet</h3>
                            <p>No campus announcements have been published.</p>
                        </div>
                    `;

                    return;
                }

                snapshot.forEach((announcementDoc) => {

                    const announcement =
                        announcementDoc.data();

                    const announcementElement =
                        document.createElement("div");

                    announcementElement.className =
                        "announcement-item";

                    announcementElement.innerHTML = `
                        <div class="announcement-icon">
                            📢
                        </div>

                        <div class="announcement-content">

                            <strong>
                                ${escapeHTML(
                                    announcement.title || "Announcement"
                                )}
                            </strong>

                            <p>
                                ${escapeHTML(
                                    announcement.message || ""
                                )}
                            </p>

                        </div>
                    `;

                    announcementsList.appendChild(
                        announcementElement
                    );

                });

            },
            (error) => {

                console.error(
                    "Error loading announcements:",
                    error
                );

                announcementsList.innerHTML = `
                    <div class="empty-state">
                        ⚠️ Unable to load announcements.
                    </div>
                `;
            }
        );
}

// ========================================
// LOAD ANNOUNCEMENTS FOR STUDENTS
// ========================================

let studentAnnouncementsUnsubscribe = null;

function loadStudentAnnouncements() {

    const announcementsList =
        document.getElementById("studentAnnouncementsList");

    if (!announcementsList) {
        return;
    }

    if (studentAnnouncementsUnsubscribe) {
        studentAnnouncementsUnsubscribe();
    }

    const announcementsQuery =
        query(
            collection(db, "announcements")
        );

    studentAnnouncementsUnsubscribe =
        onSnapshot(
            announcementsQuery,
            (snapshot) => {

                announcementsList.innerHTML = "";

                if (snapshot.empty) {

                    announcementsList.innerHTML = `
                        <div class="empty-state">
                            📢
                            <h3>No announcements yet</h3>
                            <p>There are no campus announcements at the moment.</p>
                        </div>
                    `;

                    return;
                }

                snapshot.forEach((announcementDoc) => {

                    const announcement =
                        announcementDoc.data();

                    const item =
                        document.createElement("div");

                    item.className =
                        "student-announcement-item";

                    item.innerHTML = `
                        <div class="student-announcement-icon">
                            📢
                        </div>

                        <div class="student-announcement-content">

                            <strong>
                                ${escapeHTML(
                                    announcement.title ||
                                    "Campus Announcement"
                                )}
                            </strong>

                            <p>
                                ${escapeHTML(
                                    announcement.message || ""
                                )}
                            </p>

                        </div>
                    `;

                    announcementsList.appendChild(item);

                });

            },
            (error) => {

                console.error(
                    "Error loading student announcements:",
                    error
                );

                announcementsList.innerHTML = `
                    <div class="empty-state">
                        ⚠️ Unable to load announcements.
                    </div>
                `;
            }
        );
}

// ========================================
// ADMIN STATISTICS
// ========================================

function updateAdminStatistics(snapshot) {

    let total = 0;

    let pending = 0;

    let inProgress = 0;

    let resolved = 0;


    snapshot.forEach((complaintDoc) => {

        const complaint =
            complaintDoc.data();

        total++;


        if (complaint.status === "Pending") {

            pending++;

        }

        else if (complaint.status === "In Progress") {

            inProgress++;

        }

        else if (complaint.status === "Resolved") {

            resolved++;

        }

    });


    const totalElement =
        document.getElementById("adminTotal");

    const pendingElement =
        document.getElementById("adminPending");

    const inProgressElement =
        document.getElementById("adminInProgress");

    const resolvedElement =
        document.getElementById("adminResolved");


    if (totalElement) {

        totalElement.textContent = total;

    }

    if (pendingElement) {

        pendingElement.textContent = pending;

    }

    if (inProgressElement) {

        inProgressElement.textContent = inProgress;

    }

    if (resolvedElement) {

        resolvedElement.textContent = resolved;

    }

}

// ========================================
// REAL COMPLAINT STATISTICS
// ========================================

function updateStatistics(user) {

    const complaintsQuery = query(
        collection(db, "complaints"),
        where("userId", "==", user.uid)
    );

    onSnapshot(
        complaintsQuery,
        (snapshot) => {

            let total = 0;
            let pending = 0;
            let inProgress = 0;
            let resolved = 0;


            // Count real complaints from Firebase
            snapshot.forEach((complaintDoc) => {

                const complaint = complaintDoc.data();

                total++;

                if (complaint.status === "Pending") {

                    pending++;

                }

                else if (complaint.status === "In Progress") {

                    inProgress++;

                }

                else if (complaint.status === "Resolved") {

                    resolved++;

                }

            });


            // Calculate real percentages
            const pendingPercentage =
                total > 0
                    ? Math.round((pending / total) * 100)
                    : 0;

            const inProgressPercentage =
                total > 0
                    ? Math.round((inProgress / total) * 100)
                    : 0;

            const resolvedPercentage =
                total > 0
                    ? Math.round((resolved / total) * 100)
                    : 0;


            // ========================================
            // UPDATE PERCENTAGE TEXT
            // ========================================

            const resolvedPercentageElement =
                document.getElementById("resolvedPercentage");

            const inProgressPercentageElement =
                document.getElementById("inProgressPercentage");

            const pendingPercentageElement =
                document.getElementById("pendingPercentage");


            if (resolvedPercentageElement) {

                resolvedPercentageElement.textContent =
                    resolvedPercentage + "%";

            }

            if (inProgressPercentageElement) {

                inProgressPercentageElement.textContent =
                    inProgressPercentage + "%";

            }

            if (pendingPercentageElement) {

                pendingPercentageElement.textContent =
                    pendingPercentage + "%";

            }


            // ========================================
            // UPDATE REAL PROGRESS BARS
            // ========================================

            const resolvedProgress =
                document.getElementById("resolvedProgress");

            const inProgressProgress =
                document.getElementById("inProgressProgress");

            const pendingProgress =
                document.getElementById("pendingProgress");


            if (resolvedProgress) {

                resolvedProgress.style.width =
                    resolvedPercentage + "%";

            }

            if (inProgressProgress) {

                inProgressProgress.style.width =
                    inProgressPercentage + "%";

            }

            if (pendingProgress) {

                pendingProgress.style.width =
                    pendingPercentage + "%";

            }


            // ========================================
            // UPDATE STAT CARDS IF PRESENT
            // ========================================

            const statCards =
                document.querySelectorAll(
                    ".stat-card strong"
                );

            if (statCards.length >= 4) {

                statCards[0].textContent = total;
                statCards[1].textContent = pending;
                statCards[2].textContent = inProgress;
                statCards[3].textContent = resolved;

            }

        },

        (error) => {

            console.error(
                "Statistics error:",
                error
            );

        }
    );

}


// ========================================
// COMPLAINT ICON
// ========================================

function getComplaintIcon(category) {

    const icons = {

        Electrical: "⚡",

        Plumbing: "🚰",

        Cleanliness: "🧹",

        Furniture: "🪑",

        Infrastructure: "🏗️",

        Other: "📌"

    };


    return icons[category] || "📌";

}


// ========================================
// STATUS CLASS
// ========================================

function getStatusClass(status) {

    if (status === "Pending") {

        return "pending";

    }


    if (status === "In Progress") {

        return "in-progress";

    }


    if (status === "Resolved") {

        return "resolved";

    }


    return "pending";

}


// ========================================
// SECURITY: ESCAPE HTML
// ========================================

function escapeHTML(value) {

    const div =
        document.createElement("div");

    div.textContent =
        value ?? "";

    return div.innerHTML;

}

// ========================================
// REAL NOTIFICATIONS
// ========================================

let notificationsUnsubscribe = null;


// OPEN / CLOSE NOTIFICATION PANEL
window.toggleNotifications = function () {

    const panel =
        document.getElementById("notificationPanel");

    if (!panel) return;

    panel.classList.toggle("show");

};


// LOAD NOTIFICATIONS
function loadNotifications(user) {

    const notificationsQuery = query(
        collection(db, "notifications"),
        where("userId", "==", user.uid)
    );

    if (notificationsUnsubscribe) {
        notificationsUnsubscribe();
    }

    notificationsUnsubscribe = onSnapshot(
        notificationsQuery,
        (snapshot) => {

            const notificationCount =
                document.getElementById("notificationCount");

            const notificationList =
                document.getElementById("notificationList");

            if (!notificationCount || !notificationList) {
                return;
            }


            notificationList.innerHTML = "";


            let unreadCount = 0;


            if (snapshot.empty) {

                notificationList.innerHTML = `
                    <div class="no-notifications">
                        <div>🔔</div>
                        <p>No notifications yet</p>
                    </div>
                `;

                notificationCount.textContent = "0";

                return;
            }


            snapshot.forEach((notificationDoc) => {

                const notification =
                    notificationDoc.data();

                if (notification.read !== true) {
                    unreadCount++;
                }


                const item =
                    document.createElement("div");

                item.className =
                    notification.read
                        ? "notification-item"
                        : "notification-item unread";


                item.innerHTML = `

                    <div class="notification-icon">
                        ${getNotificationIcon(notification.type)}
                    </div>

                    <div class="notification-content">

                        <strong>
                            ${escapeHTML(notification.title)}
                        </strong>

                        <p>
                            ${escapeHTML(notification.message)}
                        </p>

                        <small>
                            ${formatNotificationTime(
                                notification.createdAt
                            )}
                        </small>

                    </div>

                `;


                item.addEventListener("click", async () => {
                    if (notification.read !== true) {
                        await markNotificationRead(notificationDoc.id);
                    }
                });


                notificationList.appendChild(item);

            });


            notificationCount.textContent =
                unreadCount;


            if (unreadCount === 0) {
                notificationCount.style.display =
                    "none";
            } else {
                notificationCount.style.display =
                    "flex";
            }

        },

        (error) => {

            console.error(
                "Notification error:",
                error
            );

        }
    );

}


// MARK ONE NOTIFICATION AS READ
async function markNotificationRead(notificationId) {

    try {

        await updateDoc(
            doc(db, "notifications", notificationId),
            {
                read: true
            }
        );

        // Immediately update the badge
        const notificationCount =
            document.getElementById("notificationCount");

        if (notificationCount) {

            const currentCount =
                parseInt(notificationCount.textContent) || 0;

            const newCount =
                Math.max(0, currentCount - 1);

            notificationCount.textContent = newCount;

            if (newCount === 0) {
                notificationCount.style.display = "none";
            } else {
                notificationCount.style.display = "flex";
            }

        }

    } catch (error) {

        console.error(
            "Could not mark notification as read:",
            error
        );

    }

}


// MARK ALL NOTIFICATIONS AS READ
window.markAllNotificationsRead = async function () {

    const user = auth.currentUser;

    if (!user) return;


    const notificationsQuery = query(
        collection(db, "notifications"),
        where("userId", "==", user.uid)
    );


    const snapshot =
        await getDocs(notificationsQuery);


    const updates = [];


    snapshot.forEach((notificationDoc) => {

        const notification =
            notificationDoc.data();

        if (notification.read !== true) {

            updates.push(
                updateDoc(
                    doc(
                        db,
                        "notifications",
                        notificationDoc.id
                    ),
                    {
                        read: true
                    }
                )
            );

        }

    });


    await Promise.all(updates);

};


// NOTIFICATION ICON
function getNotificationIcon(type) {

    if (type === "complaint") {
        return "📝";
    }

    if (type === "status") {
        return "🔄";
    }

    if (type === "resolved") {
        return "✅";
    }

    return "🔔";

}


// FORMAT TIME
function formatNotificationTime(timestamp) {

    if (!timestamp) {
        return "Just now";
    }

    const date =
        timestamp.toDate();

    return date.toLocaleString(
        "en-IN",
        {
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit"
        }
    );

}

// ========================================
// CLOSE LOGIN WHEN CLICKING OUTSIDE
// ========================================

window.onclick = function (event) {

    const loginModal =
        document.getElementById("loginModal");

    const profileModal =
        document.getElementById("profileModal");


    if (event.target === loginModal) {

        closeLogin();

    }


    if (event.target === profileModal) {

        closeProfile();

    }

};

// ========================================
// CAMPUSCARE PWA
// ========================================

if ("serviceWorker" in navigator) {

    window.addEventListener("load", () => {

        navigator.serviceWorker
            .register("./sw.js")
            .then(() => {
                console.log("CampusCare PWA ready.");
            })
            .catch((error) => {
                console.error(
                    "Service Worker registration failed:",
                    error
                );
            });

    });

}

// ========================================
// COMPLAINT DETAILS & TRACKING
// ========================================

window.openComplaintDetails = async function (complaintId) {

    console.log(
        "Opening complaint details:",
        complaintId
    );


    try {

        const complaintRef = doc(
            db,
            "complaints",
            complaintId
        );

        const complaintSnapshot = await getDoc(
            complaintRef
        );

        if (!complaintSnapshot.exists()) {
            alert("Complaint not found.");
            return;
        }

        const complaint = complaintSnapshot.data();

        const status = complaint.status || "Pending";

        const submittedDate =
            complaint.createdAt &&
            complaint.createdAt.toDate
                ? complaint.createdAt.toDate().toLocaleString()
                : "Date unavailable";

        let submittedClass = "completed";
        let reviewedClass = "";
        let progressClass = "";
        let resolvedClass = "";

        if (status === "Pending") {
            submittedClass = "active";
        }

        if (status === "In Progress") {
            submittedClass = "completed";
            reviewedClass = "completed";
            progressClass = "active";
        }

        if (status === "Resolved") {
            submittedClass = "completed";
            reviewedClass = "completed";
            progressClass = "completed";
            resolvedClass = "active";
        }

        const content =
            document.getElementById(
                "complaintDetailsContent"
            );

        if (!content) {
            return;
        }

        content.innerHTML = `

            <div class="complaint-details-header">

                <div class="complaint-details-icon">
                    ${getComplaintIcon(complaint.category)}
                </div>

                <div>
                    <h2>
                        ${escapeHTML(
                            complaint.title || "Untitled Complaint"
                        )}
                    </h2>

                    <span class="details-status ${getStatusClass(status)}">
                        ${escapeHTML(status)}
                    </span>
                </div>

            </div>


            <div class="complaint-details-info">

                <div class="detail-item">
                    <span>📍 Location</span>
                    <strong>
                        ${escapeHTML(
                            complaint.location || "Not specified"
                        )}
                    </strong>
                </div>

                <div class="detail-item">
                    <span>🔧 Category</span>
                    <strong>
                        ${escapeHTML(
                            complaint.category || "Other"
                        )}
                    </strong>
                </div>

                <div class="detail-item">
                    <span>🚨 Priority</span>
                    <strong>
                        ${escapeHTML(
                            complaint.priority || "Normal"
                        )}
                    </strong>
                </div>

                <div class="detail-item">
                    <span>📅 Submitted</span>
                    <strong>
                        ${escapeHTML(submittedDate)}
                    </strong>
                </div>

            </div>


            <div class="complaint-description">

                <h3>📄 Description</h3>

                <p>
                    ${escapeHTML(
                        complaint.description ||
                        "No description provided."
                    )}
                </p>

            </div>


            <div class="complaint-tracking">

                <h3>📊 Complaint Progress</h3>

                <div class="tracking-timeline">

                    <div class="tracking-step ${submittedClass}">
                        <div class="tracking-dot">✓</div>

                        <div>
                            <strong>Complaint Submitted</strong>
                            <span>Your complaint was submitted.</span>
                        </div>
                    </div>


                    <div class="tracking-line"></div>


                    <div class="tracking-step ${reviewedClass}">
                        <div class="tracking-dot">
                            ${status === "Pending" ? "2" : "✓"}
                        </div>

                        <div>
                            <strong>Admin Reviewed</strong>
                            <span>
                                ${status === "Pending"
                                    ? "Waiting for admin review."
                                    : "Admin has reviewed your complaint."
                                }
                            </span>
                        </div>
                    </div>


                    <div class="tracking-line"></div>


                    <div class="tracking-step ${progressClass}">
                        <div class="tracking-dot">
                            ${status === "In Progress"
                                ? "●"
                                : status === "Resolved"
                                    ? "✓"
                                    : "3"
                            }
                        </div>

                        <div>
                            <strong>Work In Progress</strong>
                            <span>
                                ${status === "Pending"
                                    ? "Waiting for work to begin."
                                    : status === "In Progress"
                                        ? "The complaint is being worked on."
                                        : "Work has been completed."
                                }
                            </span>
                        </div>
                    </div>


                    <div class="tracking-line"></div>


                    <div class="tracking-step ${resolvedClass}">
                        <div class="tracking-dot">
                            ${status === "Resolved" ? "✓" : "4"}
                        </div>

                        <div>
                            <strong>Resolved</strong>
                            <span>
                                ${status === "Resolved"
                                    ? "Complaint has been resolved."
                                    : "Waiting for resolution."
                                }
                            </span>
                        </div>
                    </div>

                </div>

            </div>


            ${
                complaint.userEmail
                ? `
                <div class="complaint-submitted-by">
                👤 Submitted by:
                <strong>
                    ${escapeHTML(complaint.userEmail)}
                </strong>
                </div>
                `
                : ""
            }

${
    auth.currentUser &&
    auth.currentUser.email === ADMIN_EMAIL
        ? `
            <div class="admin-details-actions">

                <h3>⚙️ Admin Controls</h3>

                <label>Update Status</label>

                <select
                    class="admin-details-status"
                    onchange="updateComplaintStatus(
                        '${complaintId}',
                        this.value,
                        '${complaint.userId}',
                        '${escapeHTML(complaint.title || "")}'
                    )"
                >
                    <option value="Pending" ${status === "Pending" ? "selected" : ""}>
                        🟠 Pending
                    </option>

                    <option value="In Progress" ${status === "In Progress" ? "selected" : ""}>
                        🔵 In Progress
                    </option>

                    <option value="Resolved" ${status === "Resolved" ? "selected" : ""}>
                        🟢 Resolved
                    </option>
                </select>

                <button
                    class="details-delete-btn"
                    onclick="deleteComplaint('${complaintId}')"
                >
                    🗑️ Delete Complaint
                </button>

            </div>
        `
        : ""
}

        `;

        document
            .getElementById("complaintDetailsModal")
            .classList.add("show");

    } catch (error) {

        console.error(
            "Complaint details error:",
            error
        );

        alert(
            "Unable to load complaint details."
        );
    }
};


// ========================================
// CLOSE COMPLAINT DETAILS
// ========================================

window.closeComplaintDetails = function () {

    const modal =
        document.getElementById(
            "complaintDetailsModal"
        );

    if (modal) {
        modal.classList.remove("show");
    }

};