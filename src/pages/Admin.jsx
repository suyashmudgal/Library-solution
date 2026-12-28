import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import AdminTable from '../components/AdminTable';
import IssueCard from '../components/IssueCard';
import RequestCard from '../components/RequestCard';
import Modal from '../components/Modal';
import Button from '../components/Button';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { formatDate } from '../utils/dateUtils';
import { formatCurrency } from '../utils/cardUtils';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  RefreshCw,
  FileSpreadsheet,
  LogOut,
  Check,
  X,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import {useAccount} from '../services/workspace';
import Install from '../components/Install';
import Sheets from '../components/Sheets';
import {
  logoutAdmin, isAdminAuthenticated,
  getAllMemberships,
  approveMembership,
  rejectMembership,
  deleteMembership,
  subscribeToMembershipUpdates,
} from '../services/workspace';


export default function Admin() {
  const navigate = useNavigate();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState('');
  const [processingId, setProcessingId] = useState(null);
  const [selectedMember, setSelectedMember] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const columns=[['name','Name'],['status','Decision'],['cardStatus','Card'],['mobile','Mobile'],['membershipPlan','Plan'],
    ['feePaid','Fee',formatCurrency],['seatNumber','Seat'],['joiningDate','Joined',formatDate],['validTill','Valid till',formatDate],
    ['paymentDate','Payment date',formatDate],['fatherName','Guardian'],['memberId','Member ID']]
  const [grid,setGrid]=useState(false)
  const [order,setOrder]=useState(null)
  const [activeTab, setActiveTab] = useState('PENDING');
  const [pageIndex,setPageIndex]=useState(0)
  const [sheet,setSheet]=useState(false)
  const [exporting,setExporting]=useState(false)
  async function exportRows(records){
    if(exporting||!records.length)return
    setExporting(true)
    try{
      const {downloadSheet}=await import('../utils/memberSheet')
      await downloadSheet(records,owner.design.brand)
      setSheet(false)
      showToast('Excel download started.')
    }catch{
      showToast('Could not download the sheet. Please retry.','error')
    }finally{setExporting(false)}
  }
  const [desktop,setDesktop]=useState(()=>window.matchMedia('(min-width: 1024px)').matches)
  useEffect(()=>{
    const media=window.matchMedia('(min-width: 1024px)')
    const resize=()=>setDesktop(media.matches)
    media.addEventListener('change',resize)
    return ()=>media.removeEventListener('change',resize)
  },[])
  useEffect(()=>setPageIndex(0),[activeTab,searchQuery])
  const [more,setMore] = useState(false);
  const [approval, preview] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const owner=useAccount();

  // Authentication check
  useEffect(() => {
    if (!isAdminAuthenticated()) {
      navigate('/admin/login', { replace: true });
    }
  }, [navigate]);

  const listVersion=React.useRef('')
  const loadMembers = async (forceRefresh = false) => {
    try {

      const data = await getAllMemberships(forceRefresh?'':listVersion.current);
      setErrorBanner('');
      listVersion.current=data.version||'';
      if (Array.isArray(data)) setMembers(data);
      else if(data.members) setMembers(data.members);
      return true;
    } catch (err) {
      console.error('Failed to load memberships:', err);
      setErrorBanner('Unable to connect to the membership service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialFetch = setTimeout(() => loadMembers(false), 0);

    // Subscribe to updates (cross-tab / storage updates)
    const unsubscribe = subscribeToMembershipUpdates(() => {
      loadMembers(false);
    });

    const timer = setInterval(() => {
      if (!document.hidden && !document.querySelector('[role="dialog"]')) loadMembers(false);
    }, 30000);
    return () => {
      clearTimeout(initialFetch);
      clearInterval(timer);
      unsubscribe();
    };
  }, []);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleApprove = (memberId) => {
    setSelectedMember(null);
    preview(members.find(m => m.memberId === memberId));
  };

  const issueCard = async (memberId) => {
    setProcessingId(memberId);
    try {
      const updated = await approveMembership(memberId);
      listVersion.current='';
      setMembers((prev) =>
        prev.map((m) => (m.memberId === memberId ? { ...m, ...updated, status: 'APPROVED', cardStatus: updated.cardStatus === 'EXPIRED' ? 'EXPIRED' : 'ACTIVE' } : m))
      );
      if (selectedMember && selectedMember.memberId === memberId) {
        setSelectedMember({ ...selectedMember, ...updated, status: 'APPROVED', cardStatus: updated.cardStatus === 'EXPIRED' ? 'EXPIRED' : 'ACTIVE' });
      }
      showToast(`Approved membership for ${updated.name || memberId}`);
      return true;
    } catch (err) {
      console.error('Approval failed:', err);
      showToast('Failed to approve membership.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (memberId) => {
    const member = members.find(m=>m.memberId===memberId);
    if (!window.confirm('Reject the application from ' + (member?.name || memberId) + '?')) return;
    setProcessingId(memberId);
    try {
      const updated = await rejectMembership(memberId);
      listVersion.current='';
      setMembers((prev) =>
        prev.map((m) => (m.memberId === memberId ? { ...m, ...updated, status: 'REJECTED', cardStatus: 'NOT_READY' } : m))
      );
      if (selectedMember && selectedMember.memberId === memberId) {
        setSelectedMember({ ...selectedMember, ...updated, status: 'REJECTED', cardStatus: 'NOT_READY' });
      }
      showToast(`Rejected membership for ${updated.name || memberId}`, 'info');
    } catch (err) {
      console.error('Rejection failed:', err);
      showToast('Failed to reject membership.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (memberId) => {
    if (!window.confirm(`Permanently delete ${members.find(m=>m.memberId===memberId)?.name} and revoke online access to card ${memberId}?`)) return;
    setProcessingId(memberId);
    try {
      await deleteMembership(memberId);listVersion.current='';
      setMembers((prev) => prev.filter((m) => m.memberId !== memberId));
      if (selectedMember && selectedMember.memberId === memberId) {
        setSelectedMember(null);
      }
      showToast(`Deleted member ${memberId}`, 'info');
    } catch (err) {
      console.error('Deletion failed:', err);
      showToast('Failed to delete member.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    navigate('/admin/login');
  };

  // Stats calculation
  const pendingCount = members.filter((m) => m.status === 'PENDING').length;
  const activeCount = members.filter((m) => m.cardStatus === 'ACTIVE').length;
  const expiredCount = members.filter((m) => m.cardStatus === 'EXPIRED').length;

  // Filtered members list
  const filteredMembers = members.filter((m) => {
    // Tab filter
    if (activeTab === 'PENDING' && m.status !== 'PENDING') return false;
    if (activeTab === 'ACTIVE' && m.cardStatus !== 'ACTIVE') return false;
    if (activeTab === 'EXPIRED' && m.cardStatus !== 'EXPIRED') return false;
    if (activeTab === 'REJECTED' && m.status !== 'REJECTED') return false;

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = m.name?.toLowerCase().includes(q);
      const matchId = m.memberId?.toLowerCase().includes(q);
      const matchMobile = m.mobile?.includes(q);
      const matchSeat = m.seatNumber?.toLowerCase().includes(q);
      return matchName || matchId || matchMobile || matchSeat;
    }
    return true;
  });

  const pageSize=25
  if(grid && order) {
    const compare=new Intl.Collator('en',{numeric:true,sensitivity:'base'})
    filteredMembers.sort((a,b)=>order.dir*compare.compare(a[order.key]??'',b[order.key]??''))
  }
  const page=Math.min(pageIndex,Math.max(0,Math.ceil(filteredMembers.length/pageSize)-1))
  const rows=filteredMembers.slice(page*pageSize,(page+1)*pageSize)
  function turnPage(next){
    setPageIndex(next)
    document.querySelector('.admin-view .mobile-filter')?.parentElement?.scrollIntoView({block:'center'})
  }
  return (
    <div className="admin-view flex-1 py-6 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {approval && <IssueCard member={approval} onClose={()=>preview(null)} onApprove={issueCard}/>}
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-2xl shadow-xl border flex items-center gap-3 text-sm font-semibold animate-slideUp ${
            toastMessage.type === 'error'
              ? 'bg-rose-900 text-white border-rose-800'
              : toastMessage.type === 'info'
              ? 'bg-slate-900 text-white border-slate-800'
              : 'bg-emerald-900 text-white border-emerald-800'
          }`}
        >
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage.message}</span>
        </div>
      )}

      {/* Top Bar: Title & Global Actions */}
      <div className="owner-top flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Admissions
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
            {owner.design.brand}
          </h1>
          <button type="button" className="owner-more" aria-expanded={more} onClick={()=>setMore(!more)}>{more?'Close':'More'} <span aria-hidden="true">•••</span></button>
        </div>

        <div className={'owner-tools flex flex-wrap items-center gap-2.5'+(more?' expanded':'')}>
          <Install/>


          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              setLoading(true);
              if (await loadMembers(true)) showToast('Applications refreshed.');
            }}
            icon={RefreshCw}
            title="Refresh applications"
          >
            Refresh
          </Button>




          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            icon={LogOut}
            className="text-slate-600 hover:text-rose-600"
          >
            Logout
          </Button>
        </div>
      </div>

      {/* Global Error Banner */}
      {errorBanner && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold flex items-center justify-between animate-fadeIn">
          <span>{errorBanner}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadMembers(true)}
            icon={RefreshCw}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {/* Pending Requests */}
        <div
          onClick={() => setActiveTab('PENDING')}
          className={`cursor-pointer bg-white rounded-2xl p-5 border transition-all hover:shadow-md text-left ${
            activeTab === 'PENDING'
              ? 'border-amber-400 ring-2 ring-amber-200'
              : 'border-slate-200/90'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Pending Requests
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{pendingCount}</span>
            <span className="text-xs text-amber-600 font-semibold">Requires Verification</span>
          </div>
        </div>

        {/* Active Members */}
        <div
          onClick={() => setActiveTab('ACTIVE')}
          className={`cursor-pointer bg-white rounded-2xl p-5 border transition-all hover:shadow-md text-left ${
            activeTab === 'ACTIVE'
              ? 'border-emerald-400 ring-2 ring-emerald-200'
              : 'border-slate-200/90'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Active Members
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{activeCount}</span>
            <span className="text-xs text-emerald-600 font-semibold">Digital Cards Live</span>
          </div>
        </div>

        {/* Expired Members */}
        <div
          onClick={() => setActiveTab('EXPIRED')}
          className={`cursor-pointer bg-white rounded-2xl p-5 border transition-all hover:shadow-md text-left ${
            activeTab === 'EXPIRED'
              ? 'border-red-400 ring-2 ring-red-200'
              : 'border-slate-200/90'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Expired Members
            </span>
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{expiredCount}</span>
            <span className="text-xs text-red-600 font-semibold">Renewal Due</span>
          </div>
        </div>
      </div>

      {/* Main Section: Membership Requests */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <strong>{members.length} applications</strong>
        <button className="cm-btn" disabled={loading||!members.length} onClick={()=>setSheet(true)}>
          <FileSpreadsheet size={18}/> Excel sheet
        </button>
      </div>
      <details className="mb-4 text-sm"><summary className="cursor-pointer">Optional Google Sheets sync</summary><Sheets owner={owner}/></details>
      <div className="grid grid-cols-2 mb-3 gap-2">
        {['Applications','Member sheet'].map((label,i)=><button key={label} aria-pressed={grid===!!i}
          className={'cm-btn '+(grid===!!i?'primary':'')} onClick={()=>{
            setGrid(!!i);setActiveTab(i?'ALL':'PENDING');setSearchQuery('');setOrder(null);setPageIndex(0);loadMembers(false)
          }}>{label}</button>)}
      </div>
      {grid&&<p className="text-sm mb-4">Saved automatically · Tap a name for details or swipe across for more columns.</p>}
      <Modal isOpen={sheet} title="Download Excel sheet" subtitle={owner.design.brand} onClose={()=>setSheet(false)}>
        <div className="grid gap-3">
          <p>Includes mobile numbers and payment details. Keep the downloaded file private.</p>
          <button className="cm-btn primary" disabled={exporting} onClick={()=>exportRows(members)}>All applications ({members.length})</button>
          <button className="cm-btn" disabled={exporting||!filteredMembers.length} onClick={()=>exportRows(filteredMembers)}>Current filter ({filteredMembers.length})</button>
          <p role="status">{exporting?'Preparing Excel file…':'Includes matching records across all pages.'}</p>
        </div>
      </Modal>
      <div className="owner-queue bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7 shadow-xs">
        {/* Controls: Search & Tabs */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 mb-6 pb-6 border-b border-slate-100">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 text-left">
              Membership Requests
            </h2>
            <p className="text-xs text-slate-500 text-left mt-0.5">
              Review admission details and payment before issuing a card.
            </p>
          </div>

          <div className="queue-controls flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search name, ID or seat"
                placeholder="Name, ID, seat"
                className="w-full text-xs sm:text-sm pl-9 pr-4 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>

            {/* Filter Tabs */}
            <select className="mobile-filter" aria-label="Filter by status" value={activeTab} onChange={e=>setActiveTab(e.target.value)}>
              <option value="PENDING">Pending</option>
              <option value="ACTIVE">Active</option>
              <option value="EXPIRED">Expired</option>
              <option value="REJECTED">Rejected</option>
              <option value="ALL">All ({members.length})</option>
            </select>
            <div className="owner-filters flex items-center p-1 bg-slate-100 rounded-xl overflow-x-auto text-xs font-medium text-slate-600">
              {['ALL', 'PENDING', 'ACTIVE', 'EXPIRED', 'REJECTED'].map((tab) => (
                <button
                  key={tab}
                  aria-pressed={activeTab===tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === tab
                      ? 'bg-white text-slate-900 font-bold shadow-xs'
                      : 'hover:text-slate-900'
                  }`}
                >
                  {tab === 'ALL'
                    ? `All (${members.length})`
                    : tab === 'PENDING'
                    ? `Pending (${pendingCount})`
                    : tab === 'ACTIVE'
                    ? `Active (${activeCount})`
                    : tab === 'EXPIRED'
                    ? `Expired (${expiredCount})`
                    : 'Rejected'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* List Content */}
        {loading ? (
          <LoadingState message="Loading membership requests..." />
        ) : filteredMembers.length === 0 ? (
          <EmptyState
            title="No membership records found"
            description={
              searchQuery
                ? `No requests match "${searchQuery}". Try clearing your search.`
                : 'No memberships found in this category.'
            }
            actionLabel={searchQuery ? 'Clear Search' : undefined}
            onAction={searchQuery ? () => setSearchQuery('') : undefined}
          />
        ) : (
          <>
            {/* Desktop Table */}
            {grid?<div className="member-ledger" tabIndex={0} role="region" aria-label="Member sheet">
              <table><thead><tr>{columns.map(([k,label])=><th key={k} scope="col" aria-sort={order?.key===k?(order.dir===1?'ascending':'descending'):'none'}>
                <button onClick={()=>{setOrder({key:k,dir:order?.key===k?-order.dir:1});setPageIndex(0)}}>{label} {order?.key===k?(order.dir===1?'↑':'↓'):'↕'}</button>
              </th>)}</tr></thead>
              <tbody>{rows.map(m=><tr key={m.memberId}>{columns.map(([k,,fmt])=>
                <td key={k}>{k==='name'?<button className="font-bold underline" onClick={()=>setSelectedMember(m)}>{m.name}</button>
                  :m[k]==null||m[k]===''?'—':fmt?fmt(m[k]):m[k]}</td>)}</tr>)}</tbody></table>
            </div>:desktop?<div>
              <AdminTable
                members={rows}
                onViewDetails={(m) => setSelectedMember(m)}
                onApprove={handleApprove}
                onReject={handleReject} onDelete={handleDelete}
                isProcessing={Boolean(processingId)}
              />
            </div>:<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rows.map((m) => (
                <RequestCard
                  key={m.memberId}
                  member={m}
                  onViewDetails={(item) => setSelectedMember(item)}
                  onApprove={handleApprove}
                  onReject={handleReject} onDelete={handleDelete}
                  isProcessing={processingId === m.memberId}
                />
              ))}
            </div>}
            {filteredMembers.length>pageSize&&<div className="flex items-center justify-between gap-2 mt-5 text-sm">
              <button className="cm-btn" disabled={!page} onClick={()=>turnPage(page-1)}>Previous</button>
              <span aria-live="polite">{page*pageSize+1}–{page*pageSize+rows.length} of {filteredMembers.length}</span>
              <button className="cm-btn" disabled={(page+1)*pageSize>=filteredMembers.length} onClick={()=>turnPage(page+1)}>Next</button>
            </div>}
          </>
        )}
      </div>

      {/* Admin Request Detail Modal */}
      <Modal
        isOpen={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title="Membership Request Verification"
        subtitle={selectedMember ? `Member ID: ${selectedMember.memberId}` : ''}
      >
        {selectedMember && (
          <div className="space-y-6 text-left">
            {/* Header Status Row */}
            <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-xs font-medium text-slate-500">Current Status:</span>
              <StatusBadge
                status={selectedMember.cardStatus || selectedMember.status}
                size="md"
              />
            </div>

            {/* Member details Section */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                Member details
              </h4>
              <div className="grid grid-cols-2 gap-3.5 text-xs bg-white p-4 rounded-xl border border-slate-200/80">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-medium">
                    Full Name
                  </span>
                  <span className="font-bold text-slate-900 text-sm">
                    {selectedMember.name}
                  </span>
                </div>
                {selectedMember.fatherName && <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-medium">
                    Parent or guardian
                  </span>
                  <span className="font-semibold text-slate-800">
                    {selectedMember.fatherName || '-'}
                  </span>
                </div>}
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-medium">
                    Mobile Number
                  </span>
                  <span className="font-mono font-semibold text-slate-800">
                    +91 {selectedMember.mobile}
                  </span>
                </div>
                {selectedMember.seatNumber && <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-medium">
                    Seat Number
                  </span>
                  <span className="font-bold text-slate-900">
                    Seat #{selectedMember.seatNumber}
                  </span>
                </div>}
              </div>
            </div>

            {/* Payment & Validity Section */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                Payment &amp; Validity Schedule
              </h4>
              <div className="grid grid-cols-2 gap-3.5 text-xs bg-white p-4 rounded-xl border border-slate-200/80">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-medium">
                    Membership Plan
                  </span>
                  <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded inline-block mt-0.5">
                    {selectedMember.membershipPlan}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-medium">
                    Fee Paid
                  </span>
                  <span className="font-bold text-slate-900 text-sm">
                    {formatCurrency(selectedMember.feePaid)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-medium">
                    Payment Date
                  </span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(selectedMember.paymentDate, 'short')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-medium">
                    Joining Date
                  </span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(selectedMember.joiningDate, 'short')}
                  </span>
                </div>
                <div className="col-span-2 bg-emerald-50/60 p-2.5 rounded-lg border border-emerald-100 flex items-center justify-between">
                  <span className="text-emerald-800 font-medium">Valid Till:</span>
                  <span className="font-bold text-emerald-950 text-sm">
                    {formatDate(selectedMember.validTill, 'long')}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
              {selectedMember.status === 'PENDING' ? (
                <>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => handleApprove(selectedMember.memberId)}
                    disabled={processingId === selectedMember.memberId}
                    icon={Check}
                    className="flex-1 font-bold bg-emerald-600 hover:bg-emerald-700"
                  >
                    ✓ APPROVE
                  </Button>
                  <Button
                    variant="dangerOutline"
                    size="md"
                    onClick={() => handleReject(selectedMember.memberId)}
                    disabled={processingId === selectedMember.memberId}
                    icon={X}
                    className="flex-1"
                  >
                    ✕ REJECT
                  </Button>
                </>
              ) : selectedMember.status === 'APPROVED' ? (
                <Link
                  to={`/card/${selectedMember.memberId}`}
                  className="flex-1"
                  onClick={() => setSelectedMember(null)}
                >
                  <Button
                    variant="secondary"
                    size="md"
                    icon={ExternalLink}
                    className="w-full font-bold"
                  >
                    Open Digital Membership Card
                  </Button>
                </Link>
              ) : (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => handleApprove(selectedMember.memberId)}
                  disabled={processingId === selectedMember.memberId}
                  icon={Check}
                  className="flex-1 font-bold"
                >
                  Re-Approve Membership
                </Button>
              )}

              <Button
                variant="outline"
                size="md"
                onClick={() => handleDelete(selectedMember.memberId)}
                disabled={processingId === selectedMember.memberId}
                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
}
