/**
 * DOLE ENERGY MONITORING LOG SCANNER
 * State Management Store for Interactive Onboarding Tutorial
 */

import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { TutorialStep, TutorialState } from '../types/tutorial';
import { TUTORIAL_STEPS } from '../data/tutorialSteps';
import { UserRole } from '../types/energy';

interface TutorialContextType {
  isActive: boolean;
  isCompleted: boolean;
  hasSeenTutorial: boolean;
  currentStepIndex: number;
  currentStep: TutorialStep | null;
  totalSteps: number;
  filteredSteps: TutorialStep[];
  startTutorial: () => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTutorial: () => void;
  finishTutorial: () => void;
  resetTutorial: () => void;
  goToStep: (index: number) => void;
}

const STORAGE_KEY = 'dole_energy_onboarding_completed_v1';

const TutorialContext = createContext<TutorialContextType | undefined>(undefined);

interface TutorialProviderProps {
  children: ReactNode;
  userRole: UserRole;
  currentView: string;
  onNavigate: (view: string) => void;
}

export const TutorialProvider: React.FC<TutorialProviderProps> = ({
  children,
  userRole,
  currentView,
  onNavigate
}) => {
  const [hasSeenTutorial, setHasSeenTutorial] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  });

  const [isActive, setIsActive] = useState<boolean>(false);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);

  // Filter steps according to active user role
  const filteredSteps = useMemo(() => {
    return TUTORIAL_STEPS.filter(step => {
      if (!step.roles) return true;
      return step.roles.includes(userRole);
    });
  }, [userRole]);

  const totalSteps = filteredSteps.length;
  const currentStep = useMemo(() => {
    if (currentStepIndex >= 0 && currentStepIndex < totalSteps) {
      return filteredSteps[currentStepIndex];
    }
    return null;
  }, [filteredSteps, currentStepIndex, totalSteps]);

  // Context-Aware Trigger: Automatically switch view if current step requires it
  useEffect(() => {
    if (isActive && currentStep?.targetView) {
      if (currentView !== currentStep.targetView) {
        onNavigate(currentStep.targetView);
      }
    }
  }, [isActive, currentStep, currentView, onNavigate]);

  // Tutorial is inactive on login/mount until user explicitly clicks the "Guide" button
  useEffect(() => {
    setIsActive(false);
  }, []);

  const startTutorial = () => {
    setIsActive(true);
    setCurrentStepIndex(0);
  };

  const nextStep = () => {
    if (currentStepIndex < totalSteps - 1) {
      setCurrentStepIndex(prev => prev + 1);
    } else {
      finishTutorial();
    }
  };

  const prevStep = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(prev => prev - 1);
    }
  };

  const skipTutorial = () => {
    setIsActive(false);
    setHasSeenTutorial(true);
    localStorage.setItem(STORAGE_KEY, 'true');
  };

  const finishTutorial = () => {
    setIsActive(false);
    setHasSeenTutorial(true);
    localStorage.setItem(STORAGE_KEY, 'true');
  };

  const resetTutorial = () => {
    localStorage.removeItem(STORAGE_KEY);
    setHasSeenTutorial(false);
    setCurrentStepIndex(0);
    setIsActive(true);
  };

  const goToStep = (index: number) => {
    if (index >= 0 && index < totalSteps) {
      setCurrentStepIndex(index);
    }
  };

  return (
    <TutorialContext.Provider
      value={{
        isActive,
        isCompleted: hasSeenTutorial,
        hasSeenTutorial,
        currentStepIndex,
        currentStep,
        totalSteps,
        filteredSteps,
        startTutorial,
        nextStep,
        prevStep,
        skipTutorial,
        finishTutorial,
        resetTutorial,
        goToStep
      }}
    >
      {children}
    </TutorialContext.Provider>
  );
};

export const useTutorial = (): TutorialContextType => {
  const context = useContext(TutorialContext);
  if (!context) {
    throw new Error('useTutorial must be used within a TutorialProvider');
  }
  return context;
};
