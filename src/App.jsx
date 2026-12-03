
import { useState, useEffect, useCallback } from 'react'

const API_URL = 'http://localhost:8080/api/tasks'
const AUTH_URL = 'http://localhost:8080/api/auth'

function readSavedAuth() {
  try {
    return JSON.parse(localStorage.getItem('taskflow_auth') || 'null')
  } catch {
    return null
  }
}

function App() {
  const [auth, setAuth] = useState(readSavedAuth)
  const [authMode, setAuthMode] = useState('login')
  const [authData, setAuthData] = useState({
    fullName: '',
    email: '',
    password: ''
  })
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  const [activeTab, setActiveTab] = useState('Overview')
  const [showForm, setShowForm] = useState(false)
  const [tasks, setTasks] = useState([])
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [selectedMember, setSelectedMember] = useState(null)

  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState('')
  const [actionError, setActionError] = useState('')

  const [searchText, setSearchText] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [assigneeFilter, setAssigneeFilter] = useState('All')

  const isLeader = auth?.role === 'TEAM_LEADER'
  const currentUserName = auth?.fullName || ''
  const currentUserEmail = auth?.email || ''

  const activityKey = auth
    ? `taskflow_activities_${auth.id ?? auth.email}`
    : 'taskflow_activities'

  const [activities, setActivities] = useState([])

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'Medium',
    status: 'To Do',
    dueDate: '',
    assignee: ''
  })

  const menuItems = isLeader
    ? [
        'Overview',
        'All Tasks',
        'My Tasks',
        'Kanban Board',
        'Team Members',
        'Activity History'
      ]
    : [
        'Overview',
        'My Tasks',
        'Kanban Board',
        'Activity History'
      ]

  // Authentication
  function handleAuthInput(e) {
    setAuthData(previous => ({
      ...previous,
      [e.target.name]: e.target.value
    }))
  }

  async function handleAuthSubmit(e) {
    e.preventDefault()
    setAuthError('')
    setAuthLoading(true)

    const endpoint = authMode === 'login' ? '/login' : '/register'

    const body = authMode === 'login'
      ? {
          email: authData.email.trim(),
          password: authData.password
        }
      : {
          fullName: authData.fullName.trim(),
          email: authData.email.trim(),
          password: authData.password
        }

    try {
      const response = await fetch(`${AUTH_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      })

      if (!response.ok) {
        const message = await getErrorMessage(
          response,
          'Authentication failed.'
        )
        throw new Error(message)
      }

      const data = await response.json()

      const userAuth = {
        token: data.token,
        id: data.id,
        fullName: data.fullName,
        email: data.email,
        role: data.role
      }

      if (!userAuth.token) {
        throw new Error('Login response did not contain a token.')
      }

      localStorage.setItem('taskflow_auth', JSON.stringify(userAuth))
      setAuth(userAuth)
      setAuthData({ fullName: '', email: '', password: '' })
      setActiveTab('Overview')
      setTasks([])
    } catch (error) {
      setAuthError(error.message || 'Unable to authenticate.')
    } finally {
      setAuthLoading(false)
    }
  }

  function logout() {
    localStorage.removeItem('taskflow_auth')
    setAuth(null)
    setTasks([])
    setActivities([])
    setShowForm(false)
    setEditingTaskId(null)
    setSelectedMember(null)
    setActiveTab('Overview')
    setApiError('')
    setActionError('')
  }

  // Authenticated API helper
  async function apiFetch(url, options = {}) {
    if (!auth?.token) {
      throw new Error('Please log in again.')
    }

    const headers = {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
      Authorization: `Bearer ${auth.token}`
    }

    const response = await fetch(url, {
      ...options,
      headers
    })

    if (response.status === 401) {
      logout()
      throw new Error('Your session expired. Please log in again.')
    }

    return response
  }

  // Read backend errors
  async function getErrorMessage(response, fallback) {
    try {
      const data = await response.json()

      if (typeof data === 'string') return data
      if (data.error) return data.error
      if (data.message) return data.message

      const firstError = Object.values(data).find(
        value => typeof value === 'string'
      )

      return firstError || fallback
    } catch {
      return fallback
    }
  }

  // Activity history
  useEffect(() => {
    if (!auth) {
      setActivities([])
      return
    }

    try {
      setActivities(
        JSON.parse(localStorage.getItem(activityKey) || '[]')
      )
    } catch {
      setActivities([])
    }
  }, [activityKey, auth])

  useEffect(() => {
    if (auth) {
      localStorage.setItem(activityKey, JSON.stringify(activities))
    }
  }, [activities, activityKey, auth])

  function logActivity(action, task) {
    const activity = {
      id: `${Date.now()}-${Math.random()}`,
      action,
      taskTitle: task.title,
      taskId: task.id,
      assignee: task.assignee || 'Unassigned',
      timestamp: new Date().toISOString()
    }

    setActivities(previous =>
      [activity, ...previous].slice(0, 200)
    )
  }

  // Load authenticated tasks
  const loadTasks = useCallback(async () => {
    if (!auth?.token) return

    try {
      setLoading(true)
      const response = await apiFetch(API_URL)

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, 'Failed to load tasks.')
        )
      }

      const data = await response.json()
      setTasks(data)
      setApiError('')
    } catch (error) {
      setApiError(error.message || 'Cannot connect to backend.')
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    if (auth?.token) {
      loadTasks()
    }
  }, [auth?.token, loadTasks])

  // Status and priority styles
  function getStatusStyle(status) {
    const styles = {
      'To Do': 'bg-amber-100 text-amber-700',
      'In Progress': 'bg-blue-100 text-blue-700',
      Done: 'bg-green-100 text-green-700'
    }

    return styles[status] || 'bg-slate-100 text-slate-700'
  }

  function getPriorityStyle(priority) {
    const styles = {
      High: 'bg-red-100 text-red-700',
      Medium: 'bg-amber-100 text-amber-700',
      Low: 'bg-green-100 text-green-700'
    }

    return styles[priority] || 'bg-slate-100 text-slate-700'
  }

  function handleChange(e) {
    setFormData(previous => ({
      ...previous,
      [e.target.name]: e.target.value
    }))
  }

  function resetForm() {
    setFormData({
      title: '',
      description: '',
      priority: 'Medium',
      status: 'To Do',
      dueDate: '',
      assignee: ''
    })
    setEditingTaskId(null)
    setShowForm(false)
    setActionError('')
  }

  // Create or update task
  async function handleSubmit(e) {
    e.preventDefault()
    setActionError('')

    if (!formData.title.trim()) {
      setActionError('Task title is required.')
      return
    }

    if (formData.title.trim().length < 3) {
      setActionError('Task title must contain at least 3 characters.')
      return
    }

    if (!isLeader && editingTaskId === null) {
      setActionError('Only the team leader can create tasks.')
      return
    }

    const taskData = {
      ...formData,
      title: formData.title.trim(),
      dueDate: formData.dueDate || null
    }

    if (isLeader) {
      taskData.assignee = formData.assignee.trim()
    } else {
      delete taskData.assignee
    }

    try {
      const response = await apiFetch(
        editingTaskId !== null
          ? `${API_URL}/${editingTaskId}`
          : API_URL,
        {
          method: editingTaskId !== null ? 'PUT' : 'POST',
          body: JSON.stringify(taskData)
        }
      )

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, 'Unable to save task.')
        )
      }

      const savedTask = await response.json()

      if (editingTaskId !== null) {
        setTasks(previous =>
          previous.map(task =>
            task.id === editingTaskId ? savedTask : task
          )
        )
        logActivity('Task updated', savedTask)
      } else {
        setTasks(previous => [...previous, savedTask])
        logActivity('Task created', savedTask)
      }

      resetForm()
      setApiError('')
    } catch (error) {
      setActionError(error.message || 'Unable to save task.')
    }
  }

  function handleEdit(task) {
    setFormData({
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'Medium',
      status: task.status || 'To Do',
      dueDate: task.dueDate || '',
      assignee: task.assignee || ''
    })

    setEditingTaskId(task.id)
    setActionError('')
    setShowForm(true)
  }

  // Delete task — leader only
  async function handleDelete(id) {
    if (!isLeader) return

    if (!window.confirm('Are you sure you want to delete this task?')) {
      return
    }

    setActionError('')
    const taskToDelete = tasks.find(task => task.id === id)

    try {
      const response = await apiFetch(`${API_URL}/${id}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, 'Unable to delete task.')
        )
      }

      setTasks(previous => previous.filter(task => task.id !== id))

      if (taskToDelete) {
        logActivity('Task deleted', taskToDelete)
      }
    } catch (error) {
      setActionError(error.message || 'Unable to delete task.')
    }
  }

  // Kanban status update
  async function handleStatusChange(task, newStatus) {
    if (task.status === newStatus) return

    setActionError('')

    const updatedTask = {
      title: task.title,
      description: task.description,
      priority: task.priority,
      status: newStatus,
      dueDate: task.dueDate || null
    }

    if (isLeader) {
      updatedTask.assignee = task.assignee || ''
    }

    try {
      const response = await apiFetch(`${API_URL}/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify(updatedTask)
      })

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, 'Unable to update task status.')
        )
      }

      const savedTask = await response.json()

      setTasks(previous =>
        previous.map(item =>
          item.id === task.id ? savedTask : item
        )
      )

      logActivity(`Status changed: ${task.status} → ${newStatus}`, savedTask)
    } catch (error) {
      setActionError(error.message || 'Unable to update task status.')
    }
  }

  // Login / registration screen
  if (!auth) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-5">
        <div className="bg-white w-full max-w-md rounded-2xl shadow-lg p-8">
          <h1 className="text-3xl font-bold text-center mb-2">
            Task<span className="text-blue-600">Flow</span>
          </h1>

          <p className="text-center text-slate-500 mb-8">
            {authMode === 'login'
              ? 'Welcome back! Sign in to continue.'
              : 'Create your TaskFlow member account.'}
          </p>

          <div className="flex bg-slate-100 rounded-lg p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login')
                setAuthError('')
              }}
              className={`flex-1 py-2 rounded-md font-medium ${
                authMode === 'login'
                  ? 'bg-white shadow text-blue-600'
                  : 'text-slate-500'
              }`}
            >
              Login
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMode('register')
                setAuthError('')
              }}
              className={`flex-1 py-2 rounded-md font-medium ${
                authMode === 'register'
                  ? 'bg-white shadow text-blue-600'
                  : 'text-slate-500'
              }`}
            >
              Register
            </button>
          </div>

          {authError && (
            <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-3 mb-5 text-sm">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <input
                name="fullName"
                value={authData.fullName}
                onChange={handleAuthInput}
                placeholder="Full name"
                className="w-full border rounded-lg p-3"
                required
              />
            )}

            <input
              type="email"
              name="email"
              value={authData.email}
              onChange={handleAuthInput}
              placeholder="Email address"
              className="w-full border rounded-lg p-3"
              required
            />

            <input
              type="password"
              name="password"
              value={authData.password}
              onChange={handleAuthInput}
              placeholder="Password"
              className="w-full border rounded-lg p-3"
              minLength={8}
              required
            />

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {authLoading
                ? 'Please wait...'
                : authMode === 'login'
                  ? 'Login'
                  : 'Create Account'}
            </button>
          </form>

          <p className="text-xs text-slate-400 text-center mt-6">
            Secure sign-in powered by TaskFlow authentication.
          </p>
        </div>
      </div>
    )
  }

  // Dashboard calculations
  const totalTasks = tasks.length
  const todoTasks = tasks.filter(task => task.status === 'To Do').length
  const progressTasks = tasks.filter(task => task.status === 'In Progress').length
  const completedTasks = tasks.filter(task => task.status === 'Done').length

  const completionPercentage = totalTasks > 0
    ? Math.round((completedTasks / totalTasks) * 100)
    : 0

  const today = new Date()
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-')

  function isOverdue(task) {
    return (
      task.dueDate &&
      task.dueDate < todayString &&
      task.status !== 'Done'
    )
  }

  const overdueTasks = tasks.filter(isOverdue).length

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = (task.title || '')
      .toLowerCase()
      .includes(searchText.toLowerCase())

    const matchesStatus =
      statusFilter === 'All' || task.status === statusFilter

    const matchesPriority =
      priorityFilter === 'All' || task.priority === priorityFilter

    const matchesAssignee =
      assigneeFilter === 'All' || task.assignee === assigneeFilter

    const matchesMyTasks =
      activeTab !== 'My Tasks' ||
      (task.assignee || '').toLowerCase() === currentUserName.toLowerCase()

    return matchesSearch && matchesStatus &&
      matchesPriority && matchesAssignee && matchesMyTasks
  })

  const assignees = [
    ...new Set(
      tasks.map(task => (task.assignee || '').trim()).filter(Boolean)
    )
  ].sort((a, b) => a.localeCompare(b))

  const teamMembers = assignees.map(name => {
    const memberTasks = tasks.filter(
      task => (task.assignee || '').trim() === name
    )

    const completed = memberTasks.filter(task => task.status === 'Done').length
    const progress = memberTasks.filter(task => task.status === 'In Progress').length
    const todo = memberTasks.filter(task => task.status === 'To Do').length

    return {
      name,
      tasks: memberTasks,
      total: memberTasks.length,
      completed,
      progress,
      todo,
      completionRate: memberTasks.length
        ? Math.round((completed / memberTasks.length) * 100)
        : 0
    }
  })

  const selectedMemberData = teamMembers.find(
    member => member.name === selectedMember
  )

  const kanbanColumns = [
    {
      title: 'To Do',
      description: 'Tasks waiting to start',
      color: 'border-t-4 border-amber-400'
    },
    {
      title: 'In Progress',
      description: 'Tasks currently being worked on',
      color: 'border-t-4 border-blue-500'
    },
    {
      title: 'Done',
      description: 'Completed tasks',
      color: 'border-t-4 border-green-500'
    }
  ]

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">

      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white p-6 shrink-0 flex flex-col">
        <h1 className="text-2xl font-bold mb-10">
          Task<span className="text-blue-400">Flow</span>
        </h1>

        <p className="text-xs uppercase text-slate-400 mb-4">
          Workspace
        </p>

        <nav className="space-y-2">
          {menuItems.map(item => (
            <button
              key={item}
              onClick={() => {
                setActiveTab(item)
                setSelectedMember(null)
                setShowForm(false)
              }}
              className={`w-full text-left px-4 py-3 rounded-lg transition ${
                activeTab === item
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {item}
            </button>
          ))}
        </nav>

        <div className="mt-auto border-t border-slate-700 pt-5">
          <p className="text-sm text-slate-400">Logged in as</p>
          <p className="font-semibold mt-1 break-words">{currentUserName}</p>
          <p className="text-xs text-slate-400">
            {isLeader ? 'Team Leader' : 'Team Member'}
          </p>
          <p className="text-xs text-slate-500 mt-1 break-all">
            {currentUserEmail}
          </p>

          <button
            onClick={logout}
            className="w-full mt-4 bg-slate-800 hover:bg-red-700 text-white py-2 rounded-lg text-sm"
          >
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-8">

        {/* Header */}
        <header className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <p className="text-sm text-slate-500">Workspace / Dashboard</p>
            <h2 className="text-3xl font-bold mt-2">{activeTab}</h2>
            <p className="text-slate-500 mt-1">
              Manage your work and stay productive.
            </p>
          </div>

          {isLeader && activeTab !== 'Activity History' && (
            <button
              onClick={() => {
                resetForm()
                setShowForm(true)
              }}
              className="bg-blue-600 text-white px-5 py-3 rounded-lg hover:bg-blue-700"
            >
              + Create Task
            </button>
          )}
        </header>

        {apiError && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg mb-5">
            {apiError}
            <button onClick={loadTasks} className="ml-3 underline font-semibold">
              Retry
            </button>
          </div>
        )}

        {actionError && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg mb-5">
            {actionError}
            <button
              onClick={() => setActionError('')}
              className="ml-3 underline font-semibold"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading && (
          <p className="text-slate-500 mb-5">Loading tasks...</p>
        )}

        {/* Create / Edit Form */}
        {showForm && (
          <section className="bg-white p-6 rounded-xl shadow-sm mb-8">
            <h3 className="text-xl font-bold mb-5">
              {editingTaskId !== null ? 'Edit Task' : 'Create New Task'}
            </h3>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <input
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="Task title"
                className="border rounded-lg p-3"
                required
              />

              {isLeader && (
                <>
                  <input
                    name="assignee"
                    value={formData.assignee}
                    onChange={handleChange}
                    placeholder="Assignee full name or email"
                    list="team-member-options"
                    className="border rounded-lg p-3"
                  />

                  <datalist id="team-member-options">
                    {assignees.map(name => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </>
              )}

              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Task description"
                className="border rounded-lg p-3 md:col-span-2"
              />

              <select
                name="priority"
                value={formData.priority}
                onChange={handleChange}
                className="border rounded-lg p-3"
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>

              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="border rounded-lg p-3"
              >
                <option>To Do</option>
                <option>In Progress</option>
                <option>Done</option>
              </select>

              <input
                type="date"
                name="dueDate"
                value={formData.dueDate}
                onChange={handleChange}
                className="border rounded-lg p-3"
              />

              <div className="flex flex-wrap gap-3 md:col-span-2">
                <button type="submit" className="bg-blue-600 text-white px-5 py-3 rounded-lg hover:bg-blue-700">
                  {editingTaskId !== null ? 'Update Task' : 'Save Task'}
                </button>

                <button type="button" onClick={resetForm} className="bg-slate-200 px-5 py-3 rounded-lg hover:bg-slate-300">
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Summary Cards */}
        {activeTab !== 'Activity History' && (
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
            {[
              ['Total Tasks', totalTasks, 'All visible tasks', 'text-blue-600'],
              ['To Do', todoTasks, 'Waiting to start', 'text-amber-600'],
              ['In Progress', progressTasks, 'Currently working', 'text-indigo-600'],
              ['Completed', completedTasks, 'Successfully finished', 'text-green-600']
            ].map(([label, count, description, color]) => (
              <div key={label} className="bg-white p-6 rounded-xl shadow-sm">
                <p className="text-slate-500 text-sm">{label}</p>
                <h3 className="text-3xl font-bold mt-3">{count}</h3>
                <p className={`text-sm mt-2 ${color}`}>{description}</p>
              </div>
            ))}
          </section>
        )}

        {/* Overview Progress */}
        {activeTab === 'Overview' && (
          <section className="bg-white p-6 rounded-xl shadow-sm mb-8">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
              <div>
                <h3 className="text-xl font-bold">Overall Progress</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Track your task completion at a glance.
                </p>
              </div>
              <span className="text-2xl font-bold text-green-600">
                {completionPercentage}%
              </span>
            </div>

            <div className="w-full bg-slate-200 rounded-full h-4 overflow-hidden">
              <div
                className="bg-green-500 h-4 rounded-full transition-all"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>

            <p className="text-sm text-slate-500 mt-3">
              {completedTasks} of {totalTasks} tasks completed
            </p>
          </section>
        )}

        {activeTab !== 'Activity History' && overdueTasks > 0 && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-8">
            <strong>{overdueTasks}</strong> task(s) are overdue. Please review them.
          </div>
        )}

        {/* Search and Filters */}
        {activeTab !== 'Team Members' && activeTab !== 'Activity History' && (
          <section className="bg-white rounded-xl shadow-sm p-6 mb-8">
            <h3 className="text-xl font-bold mb-2">Search and Filter Tasks</h3>
            <p className="text-sm text-slate-500 mb-5">
              Find tasks by title, status, priority or assignee.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              <input
                placeholder="Search tasks..."
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
                className="border rounded-lg p-3"
              />

              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="border rounded-lg p-3">
                <option value="All">All Statuses</option>
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Done">Done</option>
              </select>

              <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} className="border rounded-lg p-3">
                <option value="All">All Priorities</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>

              <select value={assigneeFilter} onChange={e => setAssigneeFilter(e.target.value)} className="border rounded-lg p-3">
                <option value="All">All Assignees</option>
                {assignees.map(name => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
          </section>
        )}

        {/* Activity History */}
        {activeTab === 'Activity History' ? (
          <section className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
              <div>
                <h3 className="text-xl font-bold">Recent Activity</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Track changes made to your tasks.
                </p>
              </div>
              <span className="bg-blue-100 text-blue-700 px-4 py-2 rounded-lg text-sm font-semibold">
                {activities.length} Activities
              </span>
            </div>

            {activities.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-5xl mb-4">📋</div>
                <h3 className="font-bold text-lg">No activity yet</h3>
                <p className="text-slate-500 mt-2">
                  Create or update a task to see activity here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {activities.map(activity => (
                  <div key={activity.id} className="flex gap-4 border-b last:border-0 pb-4">
                    <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                      {activity.action.includes('created') ? '➕' :
                        activity.action.includes('deleted') ? '🗑️' :
                          activity.action.includes('Status') ? '🔄' : '✏️'}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="font-semibold">{activity.action}</p>
                      <p className="text-sm text-slate-600 mt-1">{activity.taskTitle}</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Assignee: {activity.assignee}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {new Date(activity.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activities.length > 0 && (
              <button
                onClick={() => {
                  if (window.confirm('Clear all activity history?')) {
                    setActivities([])
                  }
                }}
                className="mt-6 text-red-600 hover:underline text-sm font-semibold"
              >
                Clear Activity History
              </button>
            )}
          </section>

        ) : activeTab === 'Team Members' && isLeader ? (
          <section>
            {selectedMemberData ? (
              <div>
                <button onClick={() => setSelectedMember(null)} className="text-blue-600 hover:underline mb-5">
                  ← Back to all team members
                </button>

                <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                  <h3 className="text-2xl font-bold mb-5">{selectedMemberData.name}</h3>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      ['Total Tasks', selectedMemberData.total],
                      ['To Do', selectedMemberData.todo],
                      ['In Progress', selectedMemberData.progress],
                      ['Completed', selectedMemberData.completed]
                    ].map(([label, value]) => (
                      <div key={label} className="bg-slate-50 rounded-lg p-4">
                        <p className="text-sm text-slate-500">{label}</p>
                        <h3 className="text-2xl font-bold mt-2">{value}</h3>
                      </div>
                    ))}
                  </div>

                  <p className="mt-5 font-semibold">
                    Completion rate: {selectedMemberData.completionRate}%
                  </p>

                  <button
                    onClick={() => {
                      setFormData({
                        title: '',
                        description: '',
                        priority: 'Medium',
                        status: 'To Do',
                        dueDate: '',
                        assignee: selectedMemberData.name
                      })
                      setEditingTaskId(null)
                      setShowForm(true)
                    }}
                    className="mt-5 bg-blue-600 text-white px-4 py-2 rounded-lg"
                  >
                    + Assign Task
                  </button>
                </div>

                <section className="bg-white rounded-xl shadow-sm p-6">
                  <h3 className="text-xl font-bold mb-5">
                    Tasks assigned to {selectedMemberData.name}
                  </h3>

                  {selectedMemberData.tasks.length === 0 ? (
                    <p className="text-slate-400">No tasks assigned.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b text-slate-500 text-sm">
                            <th className="py-4">Task</th>
                            <th>Priority</th>
                            <th>Status</th>
                            <th>Due Date</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedMemberData.tasks.map(task => (
                            <tr key={task.id} className="border-b last:border-0">
                              <td className="py-5">
                                <p className="font-medium">{task.title}</p>
                                <p className="text-xs text-slate-400">{task.description}</p>
                              </td>
                              <td>{task.priority}</td>
                              <td>{task.status}</td>
                              <td>{task.dueDate || 'Not set'}</td>
                              <td>
                                <div className="flex gap-3">
                                  <button onClick={() => handleEdit(task)} className="text-blue-600 hover:underline">Edit</button>
                                  <button onClick={() => handleDelete(task.id)} className="text-red-600 hover:underline">Delete</button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            ) : (
              <>
                <div className="flex justify-between items-center gap-3 mb-6">
                  <div>
                    <h3 className="text-xl font-bold">Team Overview</h3>
                    <p className="text-sm text-slate-500 mt-1">
                      View each member's workload and progress.
                    </p>
                  </div>
                  <span className="bg-blue-100 text-blue-700 px-4 py-2 rounded-lg text-sm font-semibold">
                    {teamMembers.length} Team Members
                  </span>
                </div>

                {teamMembers.length === 0 ? (
                  <div className="bg-white rounded-xl shadow-sm p-10 text-center">
                    <div className="text-5xl mb-4">👥</div>
                    <h3 className="text-xl font-bold mb-2">No team members yet</h3>
                    <p className="text-slate-500">Assign a task to a registered member to see them here.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {teamMembers.map(member => (
                      <div key={member.name} className="bg-white rounded-xl shadow-sm p-6">
                        <div className="flex items-center gap-4 mb-5">
                          <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xl font-bold">
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="font-bold text-lg">{member.name}</h3>
                            <p className="text-sm text-slate-500">Team Member</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 mb-5">
                          {[
                            ['Total Tasks', member.total],
                            ['Completed', member.completed],
                            ['To Do', member.todo],
                            ['In Progress', member.progress]
                          ].map(([label, value]) => (
                            <div key={label} className="bg-slate-50 rounded-lg p-3">
                              <p className="text-xs text-slate-500">{label}</p>
                              <p className="text-2xl font-bold mt-1">{value}</p>
                            </div>
                          ))}
                        </div>

                        <p className="text-sm mb-2">
                          Completion: <strong>{member.completionRate}%</strong>
                        </p>
                        <div className="w-full bg-slate-200 rounded-full h-2.5 mb-5">
                          <div className="bg-green-500 h-2.5 rounded-full" style={{ width: `${member.completionRate}%` }} />
                        </div>

                        <button onClick={() => setSelectedMember(member.name)} className="w-full bg-slate-900 text-white py-3 rounded-lg hover:bg-slate-800">
                          View Member Tasks →
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>

        ) : activeTab === 'Kanban Board' ? (
          <section>
            <div className="mb-6">
              <h3 className="text-xl font-bold">Task Board</h3>
              <p className="text-sm text-slate-500 mt-1">
                Change task status to move it between columns.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {kanbanColumns.map(column => {
                const columnTasks = filteredTasks.filter(
                  task => task.status === column.title
                )

                return (
                  <div key={column.title} className={`bg-slate-200 rounded-xl p-4 ${column.color}`}>
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="font-bold text-lg">{column.title}</h3>
                      <span className="bg-white rounded-full px-3 py-1 text-sm font-semibold">
                        {columnTasks.length}
                      </span>
                    </div>

                    <p className="text-sm text-slate-500 mb-5">{column.description}</p>

                    <div className="space-y-4">
                      {columnTasks.length === 0 ? (
                        <div className="bg-white/70 border border-dashed border-slate-300 rounded-lg p-6 text-center text-sm text-slate-400">
                          No tasks here
                        </div>
                      ) : columnTasks.map(task => (
                        <div key={task.id} className="bg-white rounded-xl p-4 shadow-sm">
                          <div className="flex justify-between items-start gap-2 mb-3">
                            <h4 className="font-semibold break-words">{task.title}</h4>
                            <span className={`text-xs font-semibold px-2 py-1 rounded-full shrink-0 ${getPriorityStyle(task.priority)}`}>
                              {task.priority}
                            </span>
                          </div>

                          <p className="text-sm text-slate-500 mb-4 break-words">
                            {task.description || 'No description provided.'}
                          </p>

                          <div className="text-xs text-slate-500 space-y-2 mb-4">
                            <p><strong>Assignee:</strong> {task.assignee || 'Unassigned'}</p>
                            <p><strong>Due date:</strong> {task.dueDate || 'Not set'}</p>
                            {isOverdue(task) && <p className="text-red-600 font-semibold">Overdue</p>}
                          </div>

                          <label className="block text-xs font-semibold text-slate-600 mb-2">
                            Change Status
                          </label>

                          <select
                            value={task.status}
                            onChange={e => handleStatusChange(task, e.target.value)}
                            className="w-full border rounded-lg p-2 text-sm bg-white"
                          >
                            <option value="To Do">To Do</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Done">Done</option>
                          </select>

                          <div className="flex gap-4 mt-4 text-sm">
                            <button onClick={() => handleEdit(task)} className="text-blue-600 hover:underline">Edit</button>
                            {isLeader && (
                              <button onClick={() => handleDelete(task.id)} className="text-red-600 hover:underline">Delete</button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

        ) : (
          <section className="bg-white rounded-xl shadow-sm p-6">
            <div className="mb-6">
              <h3 className="text-xl font-bold">
                {activeTab === 'My Tasks' ? 'My Assigned Tasks' : 'Recent Tasks'}
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Track your tasks and progress.
              </p>
            </div>

            <p className="text-sm text-slate-500 mb-4">
              Showing {filteredTasks.length} of {tasks.length} tasks
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b text-slate-500 text-sm">
                    <th className="py-4">Task</th>
                    <th>Assignee</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Due Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-10 text-slate-400">
                        {loading ? 'Loading tasks...' : 'No matching tasks found.'}
                      </td>
                    </tr>
                  ) : filteredTasks.map(task => (
                    <tr key={task.id} className="border-b last:border-0">
                      <td className="py-5">
                        <p className="font-medium">{task.title}</p>
                        <p className="text-xs text-slate-400 mt-1">{task.description}</p>
                      </td>

                      <td>{task.assignee || 'Unassigned'}</td>

                      <td>
                        <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${getPriorityStyle(task.priority)}`}>
                          {task.priority}
                        </span>
                      </td>

                      <td>
                        <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${getStatusStyle(task.status)}`}>
                          {task.status}
                        </span>
                      </td>

                      <td>
                        {task.dueDate || 'Not set'}
                        {isOverdue(task) && (
                          <span className="block text-xs text-red-600 font-semibold mt-1">Overdue</span>
                        )}
                      </td>

                      <td>
                        <div className="flex gap-3">
                          <button onClick={() => handleEdit(task)} className="text-blue-600 hover:underline">
                            Edit
                          </button>
                          {isLeader && (
                            <button onClick={() => handleDelete(task.id)} className="text-red-600 hover:underline">
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
