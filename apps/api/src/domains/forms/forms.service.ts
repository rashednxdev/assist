import { Types } from 'mongoose';
import { LpcDownload } from './models/LpcDownload.model.js';
import { User } from '../users/models/User.model.js';

export interface LpcUserDownloadRow {
  user_id: string;
  full_name_en: string;
  full_name_bn?: string;
  email: string;
  phone: string;
  download_count: number;
  last_download_at: string;
}

export interface LpcDownloadReport {
  total_downloads: number;
  guest_downloads: number;
  unique_users: number;
  last_download_at: string | null;
  users: LpcUserDownloadRow[];
}

export async function recordLpcDownload(userId: string | null): Promise<void> {
  await LpcDownload.create({
    user_id: userId && Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : null,
  });
}

export async function getLpcDownloadReport(): Promise<LpcDownloadReport> {
  const [total, guest, latest, grouped] = await Promise.all([
    LpcDownload.countDocuments(),
    LpcDownload.countDocuments({ user_id: null }),
    LpcDownload.findOne().sort({ created_at: -1 }).select('created_at').lean(),
    LpcDownload.aggregate<{ _id: Types.ObjectId; download_count: number; last_download_at: Date }>([
      { $match: { user_id: { $ne: null } } },
      {
        $group: {
          _id: '$user_id',
          download_count: { $sum: 1 },
          last_download_at: { $max: '$created_at' },
        },
      },
      { $sort: { download_count: -1, last_download_at: -1 } },
    ]),
  ]);

  const userIds = grouped.map((g) => g._id);
  const userDocs = userIds.length
    ? await User.find({ _id: { $in: userIds } })
        .select('full_name_en full_name_bn email phone')
        .lean()
    : [];
  const userMap = new Map(userDocs.map((u) => [String(u._id), u]));

  const users: LpcUserDownloadRow[] = grouped.map((g) => {
    const id = String(g._id);
    const u = userMap.get(id);
    return {
      user_id: id,
      full_name_en: u?.full_name_en ?? 'Unknown user',
      full_name_bn: u?.full_name_bn,
      email: u?.email ?? '',
      phone: u?.phone ?? '',
      download_count: g.download_count,
      last_download_at: g.last_download_at.toISOString(),
    };
  });

  return {
    total_downloads: total,
    guest_downloads: guest,
    unique_users: users.length,
    last_download_at: latest?.created_at ? latest.created_at.toISOString() : null,
    users,
  };
}
