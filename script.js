class CourseScheduleBuilder {
    constructor() {
        this.courses = [];
        this.schedule = {};
        this.nextCourseId = 1;
        this.dragOverListeners = new Map();
        this.editingCourseId = null;

        this.initializeElements();
        this.bindEvents();
        this.loadData();
        this.renderCourses();
        this.renderSchedule();
    }

    initializeElements() {
        // Course management elements
        this.addCourseBtn = document.getElementById('addCourseBtn');
        this.courseForm = document.getElementById('courseForm');
        this.saveCourseBtn = document.getElementById('saveCourseBtn');
        this.cancelCourseBtn = document.getElementById('cancelCourseBtn');
        this.coursesContainer = document.getElementById('courses');
        this.clearScheduleBtn = document.getElementById('clearScheduleBtn');
        this.exportPdfBtn = document.getElementById('exportPdfBtn');

        // Form inputs
        this.courseCodeInput = document.getElementById('courseCode');
        this.courseNameInput = document.getElementById('courseName');
        this.instructorInput = document.getElementById('instructor');
        this.locationInput = document.getElementById('location');
        this.creditsInput = document.getElementById('credits');
        this.colorInput = document.getElementById('color');

        // Schedule settings elements
        this.startTimeInput = document.getElementById('startTime');
        this.endTimeInput = document.getElementById('endTime');
        this.timeIncrementSelect = document.getElementById('timeIncrement');
        this.updateScheduleBtn = document.getElementById('updateScheduleBtn');

        // Modal elements
        this.courseModal = document.getElementById('courseModal');
        this.modalTitle = document.getElementById('modalTitle');
        this.modalBody = document.getElementById('modalBody');
        this.closeModal = document.getElementById('closeModal');
        this.closeModalBtn = document.getElementById('closeModalBtn');
        this.removeFromScheduleBtn = document.getElementById('removeFromSchedule');

        // Schedule elements
        this.scheduleGrid = document.getElementById('scheduleGrid');
    }

    bindEvents() {
        // Course management events
        this.addCourseBtn.addEventListener('click', () => this.showCourseForm());
        this.saveCourseBtn.addEventListener('click', () => this.saveCourse());
        this.cancelCourseBtn.addEventListener('click', () => this.hideCourseForm());
        this.clearScheduleBtn.addEventListener('click', () => this.clearSchedule());
        this.exportPdfBtn.addEventListener('click', () => this.exportToPDF());
        this.updateScheduleBtn.addEventListener('click', () => this.updateScheduleGrid());

        // Modal events
        this.closeModal.addEventListener('click', () => this.hideModal());
        this.closeModalBtn.addEventListener('click', () => this.hideModal());
        this.removeFromScheduleBtn.addEventListener('click', () => this.removeFromSchedule());

        // Click outside modal to close
        this.courseModal.addEventListener('click', (e) => {
            if (e.target === this.courseModal) {
                this.hideModal();
            }
        });

        // Form validation
        [this.courseCodeInput, this.courseNameInput, this.instructorInput, this.locationInput].forEach(input => {
            input.addEventListener('input', () => this.validateForm());
        });

        // Initialize schedule cell drop zones
        this.initializeScheduleDropZones();

        // Initialize course list drop zone
        this.initializeCourseListDropZone();
    }

    initializeScheduleDropZones() {
        const scheduleCells = document.querySelectorAll('.schedule-cell');
        scheduleCells.forEach(cell => {
            // Create bound event handlers
            const dragOverHandler = (e) => this.handleDragOver(e);
            const dropHandler = (e) => this.handleDrop(e);
            const dragLeaveHandler = (e) => this.handleDragLeave(e);

            // Store handlers for later removal
            this.dragOverListeners.set(cell, {
                dragover: dragOverHandler,
                drop: dropHandler,
                dragleave: dragLeaveHandler
            });

            // Add event listeners
            cell.addEventListener('dragover', dragOverHandler);
            cell.addEventListener('drop', dropHandler);
            cell.addEventListener('dragleave', dragLeaveHandler);
        });
    }

    initializeCourseListDropZone() {
        const courseList = document.querySelector('.course-list');
        if (courseList) {
            const dragOverHandler = (e) => this.handleCourseListDragOver(e);
            const dropHandler = (e) => this.handleCourseListDrop(e);
            const dragLeaveHandler = (e) => this.handleCourseListDragLeave(e);

            courseList.addEventListener('dragover', dragOverHandler);
            courseList.addEventListener('drop', dropHandler);
            courseList.addEventListener('dragleave', dragLeaveHandler);
        }
    }

    handleCourseListDragOver(e) {
        e.preventDefault();
        e.currentTarget.classList.add('drag-over');
    }

    handleCourseListDragLeave(e) {
        e.currentTarget.classList.remove('drag-over');
    }

    handleCourseListDrop(e) {
        e.preventDefault();
        e.currentTarget.classList.remove('drag-over');

        try {
            const data = JSON.parse(e.dataTransfer.getData('text/plain'));

            if (data.type === 'remove-from-schedule') {
                this.removeCourseFromSchedule(data.course.id);
                this.showMessage(`${data.course.code} removed from schedule!`, 'success');
            }
        } catch (error) {
            console.error('Error handling course list drop:', error);
        }
    }

    showCourseForm() {
        this.courseForm.style.display = 'block';
        this.addCourseBtn.style.display = 'none';

        // Reset form title and button text for new courses
        if (!this.editingCourseId) {
            const formTitle = this.courseForm.querySelector('h3');
            formTitle.textContent = 'Add New Course';
            this.saveCourseBtn.textContent = 'Save Course';
        }

        this.courseCodeInput.focus();
    }

    hideCourseForm() {
        this.courseForm.style.display = 'none';
        this.addCourseBtn.style.display = 'block';
        this.editingCourseId = null;
        this.clearForm();
    }

    clearForm() {
        this.courseCodeInput.value = '';
        this.courseNameInput.value = '';
        this.instructorInput.value = '';
        this.locationInput.value = '';
        this.creditsInput.value = '3';
        this.colorInput.value = '#667eea';
    }

    validateForm() {
        const isValid = this.courseCodeInput.value.trim() &&
            this.courseNameInput.value.trim() &&
            this.instructorInput.value.trim() &&
            this.locationInput.value.trim();
        this.saveCourseBtn.disabled = !isValid;
    }

    saveCourse() {
        const courseData = {
            code: this.courseCodeInput.value.trim().toUpperCase(),
            name: this.courseNameInput.value.trim(),
            instructor: this.instructorInput.value.trim(),
            location: this.locationInput.value.trim(),
            credits: parseInt(this.creditsInput.value),
            color: this.colorInput.value
        };

        // Check for duplicate course codes (excluding current course if editing)
        const existingCourse = this.courses.find(c => c.code === courseData.code);
        if (existingCourse && existingCourse.id !== this.editingCourseId) {
            this.showMessage('Course code already exists!', 'error');
            return;
        }

        if (this.editingCourseId) {
            // Update existing course
            const courseIndex = this.courses.findIndex(c => c.id === this.editingCourseId);
            if (courseIndex !== -1) {
                this.courses[courseIndex] = { ...this.courses[courseIndex], ...courseData };

                // Update schedule if course is scheduled
                if (this.courses[courseIndex].scheduled) {
                    const scheduleKey = `${this.courses[courseIndex].scheduledDay}-${this.courses[courseIndex].scheduledTime}`;
                    if (this.schedule[scheduleKey]) {
                        this.schedule[scheduleKey] = { ...this.schedule[scheduleKey], ...courseData };
                    }
                }

                this.showMessage('Course updated successfully!', 'success');
            }
        } else {
            // Add new course
            const course = {
                id: this.nextCourseId++,
                ...courseData,
                scheduled: false
            };
            this.courses.push(course);
            this.showMessage('Course added successfully!', 'success');
        }

        this.saveData();
        this.renderCourses();
        this.renderSchedule();
        this.hideCourseForm();
    }

    renderCourses() {
        this.coursesContainer.innerHTML = '';

        if (this.courses.length === 0) {
            this.coursesContainer.innerHTML = '<p style="text-align: center; color: #666; padding: 2rem;">No courses added yet. Click "Add Course" to get started!</p>';
            return;
        }

        // Add drop zone indicator
        const dropZone = document.createElement('div');
        dropZone.className = 'course-drop-zone';
        dropZone.innerHTML = '<p>Drop courses here to remove from schedule</p>';
        this.coursesContainer.appendChild(dropZone);

        this.courses.forEach(course => {
            const courseElement = this.createCourseElement(course);
            this.coursesContainer.appendChild(courseElement);
        });
    }

    createCourseElement(course) {
        const courseDiv = document.createElement('div');
        courseDiv.className = `course-item ${course.scheduled ? 'scheduled' : ''}`;
        courseDiv.draggable = !course.scheduled;
        courseDiv.dataset.courseId = course.id;

        courseDiv.innerHTML = `
            <div class="course-code">
                <span class="course-color" style="background-color: ${course.color}"></span>
                ${course.code}
                <div class="course-actions">
                    <button class="btn-edit" onclick="event.stopPropagation(); scheduleBuilder.editCourse(${course.id})" title="Edit Course">✏️</button>
                    <button class="btn-delete" onclick="event.stopPropagation(); scheduleBuilder.deleteCourse(${course.id})" title="Delete Course">🗑️</button>
                </div>
            </div>
            <div class="course-name">${course.name}</div>
            <div class="course-meta">
                <span>${course.instructor}</span>
                <span>${course.credits} credits</span>
            </div>
        `;

        // Add drag and drop functionality
        if (!course.scheduled) {
            courseDiv.addEventListener('dragstart', (e) => this.handleDragStart(e, course));
            courseDiv.addEventListener('dragend', (e) => this.handleDragEnd(e));
        }

        // Add click to view details
        courseDiv.addEventListener('click', () => this.showCourseDetails(course));

        return courseDiv;
    }

    editCourse(courseId) {
        const course = this.courses.find(c => c.id === courseId);
        if (!course) return;

        this.editingCourseId = courseId;

        // Populate form with course data
        this.courseCodeInput.value = course.code;
        this.courseNameInput.value = course.name;
        this.instructorInput.value = course.instructor;
        this.locationInput.value = course.location || '';
        this.creditsInput.value = course.credits;
        this.colorInput.value = course.color;

        // Update form title and button text
        const formTitle = this.courseForm.querySelector('h3');
        formTitle.textContent = 'Edit Course';
        this.saveCourseBtn.textContent = 'Update Course';

        this.showCourseForm();
    }

    deleteCourse(courseId) {
        const course = this.courses.find(c => c.id === courseId);
        if (!course) return;

        if (course.scheduled) {
            this.showMessage('Cannot delete a scheduled course. Remove it from schedule first.', 'error');
            return;
        }

        if (confirm(`Are you sure you want to delete "${course.code} - ${course.name}"?`)) {
            this.courses = this.courses.filter(c => c.id !== courseId);
            this.saveData();
            this.renderCourses();
            this.showMessage('Course deleted successfully!', 'success');
        }
    }

    handleDragStart(e, course) {
        e.dataTransfer.setData('text/plain', JSON.stringify({
            type: 'schedule-course',
            course: course
        }));
        e.target.classList.add('dragging');
        console.log('Drag started for course:', course.code);
    }

    handleDragEnd(e) {
        e.target.classList.remove('dragging');
        console.log('Drag ended');
    }


    handleDragOver(e) {
        e.preventDefault();
        e.target.classList.add('drag-over');
    }

    handleDragLeave(e) {
        e.target.classList.remove('drag-over');
    }

    handleDrop(e) {
        e.preventDefault();
        e.target.classList.remove('drag-over');

        console.log('Drop event triggered on:', e.target);

        try {
            const data = JSON.parse(e.dataTransfer.getData('text/plain'));

            // Handle scheduling new courses
            if (!data.type || data.type === 'schedule-course') {
                const courseData = data.type ? data.course : data;
                const day = e.target.dataset.day;
                const time = e.target.dataset.time;

                console.log('Course data:', courseData);
                console.log('Day:', day, 'Time:', time);

                if (this.canScheduleCourse(courseData, day, time)) {
                    this.scheduleCourse(courseData, day, time);
                } else {
                    this.showMessage('Cannot schedule course - time conflict detected!', 'error');
                }
            }
        } catch (error) {
            console.error('Error handling drop:', error);
        }
    }

    canScheduleCourse(course, day, time) {
        const scheduleKey = `${day}-${time}`;

        // Check if time slot is already occupied
        if (this.schedule[scheduleKey]) {
            return false;
        }

        // Check if course is already scheduled
        if (course.scheduled) {
            return false;
        }

        return true;
    }

    scheduleCourse(course, day, time) {
        const scheduleKey = `${day}-${time}`;

        // Update course status
        const courseIndex = this.courses.findIndex(c => c.id === course.id);
        if (courseIndex !== -1) {
            this.courses[courseIndex].scheduled = true;
            this.courses[courseIndex].scheduledDay = day;
            this.courses[courseIndex].scheduledTime = time;
        }

        // Add to schedule
        this.schedule[scheduleKey] = {
            ...course,
            scheduledDay: day,
            scheduledTime: time
        };

        this.saveData();
        this.renderCourses();
        this.renderSchedule();
        this.showMessage(`${course.code} scheduled successfully!`, 'success');
    }

    renderSchedule() {
        // Clear existing scheduled courses
        document.querySelectorAll('.scheduled-course').forEach(course => course.remove());

        // Render scheduled courses
        Object.values(this.schedule).forEach(course => {
            const cell = document.querySelector(`[data-day="${course.scheduledDay}"][data-time="${course.scheduledTime}"]`);
            if (cell) {
                const courseElement = this.createScheduledCourseElement(course);
                cell.appendChild(courseElement);
            }
        });
    }

    createScheduledCourseElement(course) {
        const courseDiv = document.createElement('div');
        courseDiv.className = 'scheduled-course';
        courseDiv.style.backgroundColor = course.color;
        courseDiv.style.color = this.getContrastColor(course.color);
        courseDiv.dataset.courseId = course.id;
        courseDiv.draggable = true;

        courseDiv.innerHTML = `
            <div class="course-code">${course.code}</div>
            <div class="course-time">${course.scheduledTime}</div>
            <button class="remove-btn" onclick="event.stopPropagation(); scheduleBuilder.removeCourseFromSchedule(${course.id})">×</button>
        `;

        // Add drag events for removing from schedule
        courseDiv.addEventListener('dragstart', (e) => this.handleScheduleDragStart(e, course));
        courseDiv.addEventListener('dragend', (e) => this.handleScheduleDragEnd(e));
        courseDiv.addEventListener('click', () => this.showCourseDetails(course));

        return courseDiv;
    }

    handleScheduleDragStart(e, course) {
        e.dataTransfer.setData('text/plain', JSON.stringify({
            type: 'remove-from-schedule',
            course: course
        }));
        e.target.classList.add('dragging');
        console.log('Drag started for scheduled course:', course.code);
    }

    handleScheduleDragEnd(e) {
        e.target.classList.remove('dragging');
        console.log('Schedule drag ended');
    }

    getContrastColor(hexColor) {
        // Remove # if present
        hexColor = hexColor.replace('#', '');

        // Handle 3-character hex codes
        if (hexColor.length === 3) {
            hexColor = hexColor.split('').map(char => char + char).join('');
        }

        // Convert to RGB
        const r = parseInt(hexColor.substr(0, 2), 16);
        const g = parseInt(hexColor.substr(2, 2), 16);
        const b = parseInt(hexColor.substr(4, 2), 16);

        // Calculate relative luminance using WCAG formula
        const getLuminance = (color) => {
            const sRGB = color / 255;
            return sRGB <= 0.03928 ? sRGB / 12.92 : Math.pow((sRGB + 0.055) / 1.055, 2.4);
        };

        const luminance = 0.2126 * getLuminance(r) + 0.7152 * getLuminance(g) + 0.0722 * getLuminance(b);

        // Return black for light colors, white for dark colors
        return luminance > 0.5 ? '#000000' : '#ffffff';
    }

    removeCourseFromSchedule(courseId) {
        const course = Object.values(this.schedule).find(c => c.id === courseId);
        if (course) {
            const scheduleKey = `${course.scheduledDay}-${course.scheduledTime}`;
            delete this.schedule[scheduleKey];

            // Update course status
            const courseIndex = this.courses.findIndex(c => c.id === courseId);
            if (courseIndex !== -1) {
                this.courses[courseIndex].scheduled = false;
                delete this.courses[courseIndex].scheduledDay;
                delete this.courses[courseIndex].scheduledTime;
            }

            this.saveData();
            this.renderCourses();
            this.renderSchedule();
            this.showMessage(`${course.code} removed from schedule!`, 'success');
        }
    }

    showCourseDetails(course) {
        this.modalTitle.textContent = course.code;
        this.modalBody.innerHTML = `
            <div style="margin-bottom: 1rem;">
                <strong>Course Name:</strong> ${course.name}
            </div>
            <div style="margin-bottom: 1rem;">
                <strong>Instructor:</strong> ${course.instructor}
            </div>
            <div style="margin-bottom: 1rem;">
                <strong>Location:</strong> ${course.location || 'Not specified'}
            </div>
            <div style="margin-bottom: 1rem;">
                <strong>Credits:</strong> ${course.credits}
            </div>
            <div style="margin-bottom: 1rem;">
                <strong>Color:</strong> 
                <span class="course-color" style="background-color: ${course.color}"></span>
                ${course.color}
            </div>
            ${course.scheduled ? `
                <div style="margin-bottom: 1rem;">
                    <strong>Scheduled:</strong> ${this.formatDay(course.scheduledDay)} at ${course.scheduledTime}
                </div>
            ` : '<div style="margin-bottom: 1rem;"><strong>Status:</strong> Not scheduled</div>'}
        `;

        this.removeFromScheduleBtn.style.display = course.scheduled ? 'block' : 'none';
        this.currentModalCourse = course;
        this.courseModal.style.display = 'flex';
    }

    updateScheduleGrid() {
        const startTime = this.startTimeInput.value;
        const endTime = this.endTimeInput.value;
        const increment = parseInt(this.timeIncrementSelect.value);

        if (startTime >= endTime) {
            this.showMessage('Start time must be before end time!', 'error');
            return;
        }

        // Clear existing schedule grid content
        const scheduleGrid = document.getElementById('scheduleGrid');
        scheduleGrid.innerHTML = '';

        // Add headers
        scheduleGrid.appendChild(this.createTimeHeader());
        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        days.forEach(day => {
            scheduleGrid.appendChild(this.createDayHeader(day));
        });

        // Generate time slots
        const timeSlots = this.generateTimeSlots(startTime, endTime, increment);
        timeSlots.forEach(timeSlot => {
            scheduleGrid.appendChild(this.createTimeSlot(timeSlot));
            days.forEach(day => {
                scheduleGrid.appendChild(this.createScheduleCell(day.toLowerCase(), timeSlot));
            });
        });

        // Reinitialize drop zones
        this.initializeScheduleDropZones();

        // Re-render scheduled courses
        this.renderSchedule();

        this.showMessage('Schedule updated successfully!', 'success');
    }

    createTimeHeader() {
        const header = document.createElement('div');
        header.className = 'time-header';
        return header;
    }

    createDayHeader(day) {
        const header = document.createElement('div');
        header.className = 'day-header';
        header.textContent = day;
        return header;
    }

    createTimeSlot(time) {
        const slot = document.createElement('div');
        slot.className = 'time-slot';
        slot.textContent = this.formatTimeDisplay(time);
        return slot;
    }

    createScheduleCell(day, time) {
        const cell = document.createElement('div');
        cell.className = 'schedule-cell';
        cell.dataset.day = day;
        cell.dataset.time = time;
        return cell;
    }

    generateTimeSlots(startTime, endTime, incrementMinutes) {
        const slots = [];
        const start = this.timeToMinutes(startTime);
        const end = this.timeToMinutes(endTime);

        for (let minutes = start; minutes < end; minutes += incrementMinutes) {
            slots.push(this.minutesToTime(minutes));
        }

        return slots;
    }

    timeToMinutes(timeString) {
        const [hours, minutes] = timeString.split(':').map(Number);
        return hours * 60 + minutes;
    }

    minutesToTime(minutes) {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
    }

    formatTimeDisplay(time) {
        const [hours, minutes] = time.split(':').map(Number);
        const period = hours >= 12 ? 'PM' : 'AM';
        const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
        return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
    }

    formatDay(day) {
        const days = {
            'monday': 'Monday',
            'tuesday': 'Tuesday',
            'wednesday': 'Wednesday',
            'thursday': 'Thursday',
            'friday': 'Friday',
            'saturday': 'Saturday',
            'sunday': 'Sunday'
        };
        return days[day] || day;
    }

    hideModal() {
        this.courseModal.style.display = 'none';
        this.currentModalCourse = null;
    }

    removeFromSchedule() {
        if (this.currentModalCourse) {
            this.removeCourseFromSchedule(this.currentModalCourse.id);
            this.hideModal();
        }
    }

    clearSchedule() {
        if (Object.keys(this.schedule).length === 0) {
            this.showMessage('Schedule is already empty!', 'error');
            return;
        }

        if (confirm('Are you sure you want to clear the entire schedule?')) {
            // Reset all courses to unscheduled
            this.courses.forEach(course => {
                course.scheduled = false;
                delete course.scheduledDay;
                delete course.scheduledTime;
            });

            this.schedule = {};
            this.saveData();
            this.renderCourses();
            this.renderSchedule();
            this.showMessage('Schedule cleared successfully!', 'success');
        }
    }

    async exportToPDF() {
        if (Object.keys(this.schedule).length === 0) {
            this.showMessage('No courses scheduled to export!', 'error');
            return;
        }

        try {
            this.exportPdfBtn.textContent = 'Exporting...';
            this.exportPdfBtn.disabled = true;

            // Create a temporary container for PDF content
            const pdfContainer = document.createElement('div');
            pdfContainer.style.position = 'absolute';
            pdfContainer.style.left = '-9999px';
            pdfContainer.style.width = '800px';
            pdfContainer.style.backgroundColor = 'white';
            pdfContainer.style.padding = '2rem';
            pdfContainer.style.fontFamily = 'Arial, sans-serif';

            // Generate PDF content
            pdfContainer.innerHTML = this.generatePDFContent();
            document.body.appendChild(pdfContainer);

            // Convert to canvas and then to PDF
            const canvas = await html2canvas(pdfContainer, {
                scale: 2,
                useCORS: true,
                backgroundColor: 'white'
            });

            document.body.removeChild(pdfContainer);

            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF('l', 'mm', 'a4');

            const imgData = canvas.toDataURL('image/png');
            const imgWidth = 297; // A4 width in mm
            const pageHeight = 210; // A4 height in mm
            const imgHeight = (canvas.height * imgWidth) / canvas.width;
            let heightLeft = imgHeight;

            let position = 0;

            pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;

            while (heightLeft >= 0) {
                position = heightLeft - imgHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
                heightLeft -= pageHeight;
            }

            // Save the PDF
            const fileName = `course-schedule-${new Date().toISOString().split('T')[0]}.pdf`;
            pdf.save(fileName);

            this.showMessage('PDF exported successfully!', 'success');

        } catch (error) {
            console.error('Error exporting PDF:', error);
            this.showMessage('Error exporting PDF. Please try again.', 'error');
        } finally {
            this.exportPdfBtn.textContent = 'Export PDF';
            this.exportPdfBtn.disabled = false;
        }
    }

    generatePDFContent() {
        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        const startTime = this.startTimeInput.value;
        const endTime = this.endTimeInput.value;
        const increment = parseInt(this.timeIncrementSelect.value);
        const times = this.generateTimeSlots(startTime, endTime, increment);

        let html = `
            <div style="text-align: center; margin-bottom: 2rem; padding: 1rem; background: #f8f9fa; border-radius: 8px;">
                <h1 style="color: #333; margin-bottom: 0.5rem; font-size: 2rem;">📚 College Course Schedule</h1>
                <p style="color: #666; font-size: 1.1rem;">Generated on ${new Date().toLocaleDateString()}</p>
                <p style="color: #888; font-size: 0.9rem;">Schedule: ${this.formatTimeDisplay(startTime)} - ${this.formatTimeDisplay(endTime)} (${increment} min intervals)</p>
            </div>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 2rem; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                <thead>
                    <tr style="background: linear-gradient(135deg, #4a90e2, #357abd); color: white;">
                        <th style="padding: 1rem; border: 1px solid #ddd; text-align: center; font-weight: 600;">Time</th>
                        ${days.map(day => `<th style="padding: 1rem; border: 1px solid #ddd; text-align: center; font-weight: 600;">${day}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
        `;

        times.forEach(time => {
            html += `
                <tr>
                    <td style="padding: 0.75rem; border: 1px solid #ddd; text-align: center; background-color: #f8f9fa; font-weight: 500;">
                        ${time}
                    </td>
            `;

            days.forEach(day => {
                const dayKey = day.toLowerCase();
                const scheduleKey = `${dayKey}-${time}`;
                const course = this.schedule[scheduleKey];

                if (course) {
                    html += `
                        <td style="padding: 0.5rem; border: 1px solid #ddd; text-align: center; background-color: ${course.color}; color: white; font-weight: 500;">
                            <div style="font-size: 0.9rem; font-weight: 600;">${course.code}</div>
                            <div style="font-size: 0.8rem; opacity: 0.9;">${course.instructor}</div>
                        </td>
                    `;
                } else {
                    html += `<td style="padding: 0.75rem; border: 1px solid #ddd; background-color: white;"></td>`;
                }
            });

            html += '</tr>';
        });

        html += `
                </tbody>
            </table>
            
            <div style="margin-top: 2rem;">
                <h3 style="color: #333; margin-bottom: 1rem;">Course Summary</h3>
                <table style="width: 100%; border-collapse: collapse;">
                        <thead>
                        <tr style="background: linear-gradient(135deg, #4a90e2, #357abd); color: white;">
                            <th style="padding: 0.75rem; border: 1px solid #ddd; text-align: left; font-weight: 600;">Course Code</th>
                            <th style="padding: 0.75rem; border: 1px solid #ddd; text-align: left; font-weight: 600;">Course Name</th>
                            <th style="padding: 0.75rem; border: 1px solid #ddd; text-align: left; font-weight: 600;">Instructor</th>
                            <th style="padding: 0.75rem; border: 1px solid #ddd; text-align: left; font-weight: 600;">Location</th>
                            <th style="padding: 0.75rem; border: 1px solid #ddd; text-align: center; font-weight: 600;">Credits</th>
                            <th style="padding: 0.75rem; border: 1px solid #ddd; text-align: left; font-weight: 600;">Schedule</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        Object.values(this.schedule).forEach(course => {
            html += `
                <tr style="background-color: ${course.color}; color: ${this.getContrastColor(course.color)};">
                    <td style="padding: 0.75rem; border: 1px solid #ddd; font-weight: 600;">${course.code}</td>
                    <td style="padding: 0.75rem; border: 1px solid #ddd;">${course.name}</td>
                    <td style="padding: 0.75rem; border: 1px solid #ddd;">${course.instructor}</td>
                    <td style="padding: 0.75rem; border: 1px solid #ddd;">${course.location || 'Not specified'}</td>
                    <td style="padding: 0.75rem; border: 1px solid #ddd; text-align: center; font-weight: 600;">${course.credits}</td>
                    <td style="padding: 0.75rem; border: 1px solid #ddd; font-weight: 500;">${this.formatDay(course.scheduledDay)} at ${this.formatTimeDisplay(course.scheduledTime)}</td>
                </tr>
            `;
        });

        html += `
                    </tbody>
                </table>
            </div>
        `;

        return html;
    }

    showMessage(message, type) {
        // Remove existing messages
        document.querySelectorAll('.message').forEach(msg => msg.remove());

        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        messageDiv.textContent = message;

        // Insert at the top of the container
        const container = document.querySelector('.container');
        container.insertBefore(messageDiv, container.firstChild);

        // Auto-remove after 3 seconds
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 3000);
    }

    saveData() {
        const data = {
            courses: this.courses,
            schedule: this.schedule,
            nextCourseId: this.nextCourseId
        };
        localStorage.setItem('courseScheduleData', JSON.stringify(data));
    }

    loadData() {
        const saved = localStorage.getItem('courseScheduleData');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                this.courses = data.courses || [];
                this.schedule = data.schedule || {};
                this.nextCourseId = data.nextCourseId || 1;
            } catch (error) {
                console.error('Error loading saved data:', error);
                this.courses = [];
                this.schedule = {};
                this.nextCourseId = 1;
            }
        }
    }
}

// Initialize the application
let scheduleBuilder;
document.addEventListener('DOMContentLoaded', () => {
    scheduleBuilder = new CourseScheduleBuilder();
});
