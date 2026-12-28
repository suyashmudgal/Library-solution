import React from 'react';
import StatusBadge from './StatusBadge';
import Button from './Button';
import { formatDate } from '../utils/dateUtils';
import { formatCurrency } from '../utils/cardUtils';
import { Trash2, Check, X, Eye, ExternalLink, Phone, Armchair } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function RequestCard({
  member,
  onViewDetails,
  onApprove,
  onReject, onDelete,
  isProcessing = false,
}) {
  const isPending = member.status === 'PENDING';
  const isApproved = member.status === 'APPROVED';

  return (
    <div className="owner-request bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs hover:shadow-md transition-all text-left">
      {/* Top row: Member ID & Status */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
        <div>
          <span className="font-mono text-sm font-bold text-slate-900">
            {member.memberId}
          </span>
        </div>
        <StatusBadge status={member.cardStatus || member.status} size="sm" />
      </div>

      {/* Member Main Info */}
      <div className="space-y-2 mb-3.5">
        <div className="flex items-start justify-between">
          <div>
            <h4 className="text-base font-bold text-slate-900 leading-snug">
              {member.name}
            </h4>
            {member.fatherName && <p className="text-xs text-slate-500">Guardian · {member.fatherName}</p>}
          </div>
          {member.seatNumber && <div className="text-right">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
              <Armchair className="w-3.5 h-3.5 text-slate-500" />
              Seat {member.seatNumber}
            </span>
          </div>}
        </div>

        {/* Quick Details Chips */}
        <div className="grid grid-cols-2 gap-2 text-xs pt-1">
          <div className="flex items-center gap-1.5 text-slate-600 bg-slate-50 p-2 rounded-lg">
            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-mono font-medium">{member.mobile}</span>
          </div>
          <div className="flex items-center flex-wrap justify-between bg-slate-50 p-2 rounded-lg text-slate-900">
            <span className="font-medium">{member.membershipPlan}</span>
            <span className="font-bold">{formatCurrency(member.feePaid)}</span>
          </div>
        </div>

        {/* Validity timeline */}
        <div className="text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-1 px-1">
          <span>Joining: <strong className="text-slate-700">{formatDate(member.joiningDate, 'short')}</strong></span>
          <span>Valid Till: <strong className="text-slate-700">{formatDate(member.validTill, 'short')}</strong></span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="request-actions pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onViewDetails(member)}
          icon={Eye}
          className="flex-1"
        >
          Details
        </Button>

        {isPending && (
          <>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onApprove(member.memberId)}
              disabled={isProcessing}
              icon={Check}
              className="flex-1"
            >
              Preview &amp; approve
            </Button>
            <Button
              variant="dangerOutline"
              size="sm"
              onClick={() => onReject(member.memberId)}
              disabled={isProcessing}
              icon={X}
              className="px-2.5"
              aria-label="Reject application"
            >Reject</Button>
          </>
        )}

        <button type="button" aria-label={"Delete "+member.name} title="Delete member" disabled={isProcessing} onClick={()=>onDelete(member.memberId)} className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg"><Trash2 size={17}/></button>
                    {isApproved && (
          <Link to={`/card/${member.memberId}`} className="cm-btn primary flex-1">
            <ExternalLink size={16}/> View card
          </Link>
        )}
      </div>
    </div>
  );
}
