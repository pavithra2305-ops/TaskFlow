
package com.taskflow.controller;

import com.taskflow.entity.Role;
import com.taskflow.entity.Task;
import com.taskflow.entity.User;
import com.taskflow.repository.TaskRepository;
import com.taskflow.repository.UserRepository;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/tasks")
@CrossOrigin(origins = "http://localhost:5173")
public class TaskController {

    private final TaskRepository taskRepository;
    private final UserRepository userRepository;

    public TaskController(
            TaskRepository taskRepository,
            UserRepository userRepository) {
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
    }

    private User getCurrentUser(Authentication authentication) {
        return userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "User not found"));
    }

    private boolean isLeader(User user) {
        return user.getRole() == Role.TEAM_LEADER;
    }

    private void requireLeader(User user) {
        if (!isLeader(user)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the team leader can perform this action");
        }
    }

    private Task getAccessibleTask(Long id, User user) {
        Task task;

        if (isLeader(user)) {
            task = taskRepository.findById(id)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Task not found"));
        } else {
            task = taskRepository.findByIdAndAssignedTo_Id(id, user.getId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Task not found"));
        }

        return task;
    }

    // Leader sees all tasks; members see only their assigned tasks.
    @GetMapping
    public List<Task> getAllTasks(Authentication authentication) {
        User user = getCurrentUser(authentication);

        if (isLeader(user)) {
            return taskRepository.findAll();
        }

        return taskRepository.findAllByAssignedTo_Id(user.getId());
    }

    // Get one task only if the user is allowed to access it.
    @GetMapping("/{id}")
    public ResponseEntity<Task> getTaskById(
            @PathVariable Long id,
            Authentication authentication) {

        User user = getCurrentUser(authentication);
        return ResponseEntity.ok(getAccessibleTask(id, user));
    }

    // Only the team leader can create and assign tasks.
    @PostMapping
    public ResponseEntity<Task> createTask(
            @Valid @RequestBody Task task,
            Authentication authentication) {

        User user = getCurrentUser(authentication);
        requireLeader(user);

        if (task.getAssignee() != null &&
                !task.getAssignee().isBlank()) {

            User member = userRepository
                    .findByEmailIgnoreCase(task.getAssignee())
                    .or(() -> userRepository.findByFullNameIgnoreCase(
                            task.getAssignee()))
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Assigned member does not exist"));

            task.setAssignedTo(member);
            task.setAssignee(member.getFullName());
        }

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(taskRepository.save(task));
    }

    // Leader can edit any task. Members can edit their own assigned tasks.
    @PutMapping("/{id}")
    public ResponseEntity<Task> updateTask(
            @PathVariable Long id,
            @Valid @RequestBody Task updatedTask,
            Authentication authentication) {

        User user = getCurrentUser(authentication);
        Task task = getAccessibleTask(id, user);

        task.setTitle(updatedTask.getTitle());
        task.setDescription(updatedTask.getDescription());
        task.setStatus(updatedTask.getStatus());
        task.setPriority(updatedTask.getPriority());
        task.setDueDate(updatedTask.getDueDate());

        // Only the leader can change task assignment.
        if (isLeader(user)) {
            if (updatedTask.getAssignee() == null ||
                    updatedTask.getAssignee().isBlank()) {
                task.setAssignee(null);
                task.setAssignedTo(null);
            } else {
                User member = userRepository
                        .findByEmailIgnoreCase(updatedTask.getAssignee())
                        .or(() -> userRepository.findByFullNameIgnoreCase(
                                updatedTask.getAssignee()))
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.BAD_REQUEST,
                                "Assigned member does not exist"));

                task.setAssignedTo(member);
                task.setAssignee(member.getFullName());
            }
        }

        return ResponseEntity.ok(taskRepository.save(task));
    }

    // Only the team leader can delete tasks.
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTask(
            @PathVariable Long id,
            Authentication authentication) {

        User user = getCurrentUser(authentication);
        requireLeader(user);

        if (!taskRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        taskRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
