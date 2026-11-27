export const SAMPLE_DOCUMENTS = [
  {
    title: "CS301 Operating Systems Syllabus.txt",
    docType: "syllabus" as const,
    text: `Chapter 1: Process Management and CPU Scheduling
1.1 Process states, Process Control Block (PCB), and context switching.
1.2 CPU scheduling algorithms: FCFS, SJF, Round Robin, and Priority Scheduling.

---PAGE---
Chapter 2: Deadlocks and Synchronization
2.1 Critical section problem, mutex locks, and semaphores.
2.2 Deadlock characterization (Coffman conditions), Banker's Algorithm, and deadlock recovery.

---PAGE---
Chapter 3: Memory Management and Virtual Memory
3.1 Paging, page tables, TLB, and segmentation.
3.2 Demand paging, page replacement algorithms (FIFO, LRU, Optimal), and thrashing.

---PAGE---
Chapter 4: File Systems and Disk Scheduling
4.1 File allocation methods (contiguous, linked, indexed) and i-nodes.
4.2 Disk scheduling: FCFS, SSTF, SCAN, and C-SCAN.`,
  },
  {
    title: "OS Lecture Notes (Units 1-4).txt",
    docType: "notes" as const,
    text: `Chapter 1: Process Management and CPU Scheduling
Section 1.1: Process Control Block and Context Switch
A process is a program in execution. Each process is represented in the OS by a Process Control Block (PCB) containing process state, program counter, CPU registers, scheduling information, and memory-management info. Context switching saves the state of the old process into its PCB and loads the saved state of the new process; it is pure overhead because the system does no useful work while switching.

Section 1.2: CPU Scheduling Algorithms
First-Come, First-Served (FCFS) is non-preemptive and suffers from the convoy effect, where short processes wait behind one long CPU-bound process. Shortest Job First (SJF) gives the minimum average waiting time for a given set of processes, but predicting the next CPU burst length is difficult. Round Robin (RR) assigns a fixed time quantum q; if q is very large, RR behaves like FCFS, and if q is very small, context-switch overhead dominates.

---PAGE---
Chapter 2: Deadlocks and Synchronization
Section 2.1: Semaphores and Critical Section
A semaphore is an integer variable accessed only through two atomic operations: wait() (P) and signal() (V). Binary semaphores act like mutex locks for mutual exclusion, whereas counting semaphores control access to a resource with multiple instances. Busy waiting wastes CPU cycles in spinlocks unless wait() blocks the process and places it in a waiting queue.

Section 2.2: Deadlock Conditions and Banker's Algorithm
A deadlock occurs only if all four Coffman conditions hold simultaneously: (1) Mutual Exclusion, (2) Hold and Wait, (3) No Preemption, and (4) Circular Wait. Banker's Algorithm is a deadlock avoidance algorithm that checks whether granting a resource request leaves the system in a safe state—meaning there exists at least one safe sequence of process completions.

---PAGE---
Chapter 3: Memory Management and Virtual Memory
Section 3.1: Paging and TLB
Paging avoids external fragmentation by dividing physical memory into fixed-size frames and logical memory into same-sized pages. The Translation Lookaside Buffer (TLB) is a fast hardware cache for page-table entries. Effective Access Time (EAT) improves dramatically when the TLB hit ratio is high.

Section 3.2: Page Replacement and Thrashing
Belady's Anomaly occurs in FIFO page replacement, where allocating more page frames can paradoxically increase the number of page faults. Least Recently Used (LRU) and Optimal page replacement are stack algorithms and never suffer from Belady's Anomaly. Thrashing happens when a process spends more time paging (swapping pages in and out) than executing instructions because its working set exceeds available frames.

---PAGE---
Chapter 4: File Systems and Disk Scheduling
Section 4.1: File Allocation and Inodes
Contiguous allocation supports fast sequential and random access but suffers from external fragmentation. Indexed allocation (such as UNIX i-nodes) stores all disk block pointers in an index block, supporting direct access without external fragmentation.

Section 4.2: Disk Scheduling
SSTF (Shortest Seek Time First) selects the request closest to the current head position, which can starve far requests. SCAN (elevator algorithm) moves the disk arm from one end to the other servicing requests, preventing starvation. C-SCAN moves in one direction only and jumps back to the start, giving more uniform wait times.`,
  },
  {
    title: "CS301 Past Exam Questions 2023-2025.txt",
    docType: "past_paper" as const,
    text: `Q1. Explain the convoy effect in FCFS scheduling and compare it with Round Robin time quantum trade-offs.
Q2. List the four necessary Coffman conditions for a deadlock to occur and explain how Banker's Algorithm avoids deadlock using safe states.
Q3. What is Belady's Anomaly? Which page replacement algorithm suffers from it and why don't LRU or Optimal suffer from it?
Q4. Define thrashing in virtual memory and explain its relationship with the working-set model.
Q5. Compare binary semaphores and counting semaphores in solving synchronization problems.
Q6. Why does C-SCAN provide more uniform wait times than SCAN disk scheduling?`,
  },
];