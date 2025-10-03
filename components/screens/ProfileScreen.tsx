import React from 'react';
import ProfileBadgeGrid from '../badges/ProfileBadgeGrid';

const ProfileScreen: React.FC = () => {
    return (
        <div className="max-w-7xl mx-auto animate-[fadeIn_0.5s_ease-out]">
            <div className="text-center mb-12">
                <h2 className="text-4xl font-bold bg-gradient-to-r from-purple-400 to-cyan-400 text-transparent bg-clip-text">
                    Your Profile
                </h2>
                <p className="text-gray-400 mt-2">Badges earned from completing Enhanced Scenarios.</p>
            </div>
            <ProfileBadgeGrid />
        </div>
    );
};

export default ProfileScreen;