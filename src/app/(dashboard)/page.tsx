/**
 * Dashboard Home Page
 * Main landing page after login.
 * Fetches data based on user role and delegates rendering
 * to DashboardAdmin or DashboardPersonal (all other roles).
 */

import { redirect } from 'next/navigation';
import { userService, workItemService, paymentService, financeService } from '@/services';
import { getCurrentMonth } from '@/services/finance.service';
import { contentGoalService } from '@/services/content-goal.service';
import { weeklyScheduleService } from '@/services/weekly-schedule.service';
import { contentQueueService } from '@/services/content-queue.service';
import { contentPlanService } from '@/services/content-plan.service';
import { permissionService } from '@/services/permission.service';
import { taskService } from '@/services/task.service';
import { sortTasks } from '@/constants/tasks';
import { dailyReportService } from '@/services/daily-report.service';
import { financeOverviewService } from '@/services/finance-overview.service';
import { growthGoalService } from '@/services/growth-goal.service';
import { dataFreshnessService } from '@/services/data-freshness.service';
import { todayTR } from '@/lib/utils/dates';
import { buildTodayBoard } from './today-board-data';
import { JOURNAL_LIMITS } from '@/lib/day-journal';
import { tr } from '@/lib/i18n';
import { DashboardAdmin } from './dashboard-admin';
import { DashboardPersonal } from './dashboard-personal';

export default async function DashboardPage() {
  const currentUser = await userService.getCurrentUser();

  if (!currentUser) {
    redirect('/login');
  }

  const isAdmin = currentUser.role === 'ADMIN';

  if (isAdmin) {
    const currentMonth = getCurrentMonth();
    const today = todayTR();

    const [
      dash,
      allUsers,
      paymentStats,
      monthlyFinanceStats,
      weeklyGoalProgress,
      weeklySchedule,
      contentQueue,
      streamPlans,
      freshness,
      financeTrend,
    ] = await Promise.all([
      workItemService.getDashboardData(currentMonth, 6),
      userService.getAll(),
      paymentService.getStats(),
      financeService.getStatsByMonth(currentMonth),
      contentGoalService.getWeeklyProgress(),
      weeklyScheduleService.getAll(),
      // "Bugün" şeridi için: takılan içerik, seslendirmede/kurguda olan,
      // yayına hazır bekleyen.
      contentQueueService.getAll(),
      contentPlanService.getUpcoming(),
      // Ekrandaki her sayının geçerliliği buna bağlı: hangi platformdan ne
      // kadar süredir veri geliyor. Sessiz çürümeyi görünür kılar.
      dataFreshnessService.getReport(),
      // Rakam şeridinin mini grafikleri: altı aylık gelir/gider/net.
      financeService.getMonthlyTrend(6),
    ]);
    // "Bugün" panosu: görevler, gün özetleri, para şeridi, bugünün defter kayıtları
    const [taskBoard, recentReports, writtenDates, pnl, payables, receivables, todayTransactions, growth] = await Promise.all([
      taskService.getBoard(today),
      // Son iki hafta: açık plan maddeleri günden güne taşınır (JOURNAL_LIMITS.carryDays).
      dailyReportService.getRecent(JOURNAL_LIMITS.carryDays + 1),
      dailyReportService.getWrittenDates(),
      financeOverviewService.getPnl(currentMonth),
      financeOverviewService.getPayables(),
      financeOverviewService.getReceivables(),
      financeService.getAll({ date_from: today, date_to: today }),
      growthGoalService.getView(today),
    ]);

    const { allWorkItems, unpaidTotal, contentStats, contentTrend, teamContentStats } = dash;
    const plansStream = streamPlans.filter((sp) => sp.content_type === 'STREAM');
    const board = buildTodayBoard({
      today,
      users: allUsers,
      workItems: allWorkItems,
      content: contentQueue,
      streamPlans: plansStream,
      tasks: taskBoard.tasks,
      tasksMissing: taskBoard.missingTable,
      reports: recentReports.reports,
      reportsMissing: recentReports.missingTable,
      writtenDates,
      todayTransactions,
      pnl,
      payables,
      receivables,
    });

    return (
      <DashboardAdmin
        viewer={currentUser}
        contentQueue={contentQueue}
        allWorkItems={allWorkItems}
        allUsers={allUsers}
        paymentStats={paymentStats}
        monthlyFinanceStats={monthlyFinanceStats}
        unpaidTotal={unpaidTotal}
        contentStats={contentStats}
        contentTrend={contentTrend}
        teamContentStats={teamContentStats}
        weeklyGoalProgress={weeklyGoalProgress}
        weeklySchedule={weeklySchedule}
        streamPlans={plansStream}
        currentMonth={currentMonth}
        board={board}
        growth={growth}
        freshness={freshness}
        financeTrend={financeTrend}
      />
    );
  }

  // Non-admin (team member) dashboard
  const [userWorkItems, userPayments, userTransactions] = await Promise.all([
    workItemService.getAll({ user_id: currentUser.id }),
    paymentService.getByUserId(currentUser.id),
    financeService.getByUserId(currentUser.id),
  ]);

  // Kişisel dashboard — tüm admin dışı roller. Yayıncıda ölçü harita sayısı,
  // diğer rollerde iş sayısı.
  const month = getCurrentMonth();
  // Açık planlar: yaklaşanlar + tarihi geçip hâlâ girilmemiş olanlar
  const [myPlans, allowedPages, myTasks] = await Promise.all([
    contentPlanService.getUpcoming(currentUser.id),
    permissionService.getAllowedPages(currentUser.role),
    taskService.getMine(currentUser.id),
  ]);

  return (
    <DashboardPersonal
      variant={currentUser.role === 'PUBLISHER' ? 'stream' : 'work'}
      roleLabel={tr.roles[currentUser.role as keyof typeof tr.roles] ?? currentUser.role}
      userWorkItems={userWorkItems}
      userPayments={userPayments}
      userTransactions={userTransactions}
      myPlans={myPlans}
      currentMonth={month}
      fullName={currentUser.full_name}
      avatarUrl={currentUser.avatar_url}
      joinedAt={currentUser.created_at}
      userId={currentUser.id}
      email={currentUser.email}
      allowedPages={allowedPages}
      myTasks={sortTasks(myTasks.tasks, todayTR())}
    />
  );
}
